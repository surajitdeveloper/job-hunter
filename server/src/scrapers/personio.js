/**
 * Personio ATS Scraper
 * API: https://{company}.jobs.personio.de/xml (XML feed) or /search.json
 * Site: personio.de
 * Note: Personio provides XML and JSON feeds for public career pages
 */

const KNOWN_COMPANIES = [
  { slug: 'personio', subdomain: 'personio', displayName: 'Personio' },
  { slug: 'flixbus', subdomain: 'flixbus', displayName: 'FlixBus' },
  { slug: 'celonis', subdomain: 'celonis', displayName: 'Celonis' },
  { slug: 'trade-republic', subdomain: 'trade-republic', displayName: 'Trade Republic' },
  { slug: 'scalable-capital', subdomain: 'scalable-capital', displayName: 'Scalable Capital' },
  { slug: 'contentful', subdomain: 'contentful', displayName: 'Contentful' },
  { slug: 'commercetools', subdomain: 'commercetools', displayName: 'Commercetools' },
  { slug: 'mambu', subdomain: 'mambu', displayName: 'Mambu' },
  { slug: 'solarisbank', subdomain: 'solarisbank', displayName: 'Solarisbank' },
  { slug: 'tier', subdomain: 'tier-mobility', displayName: 'TIER Mobility' },
  { slug: 'gorillas', subdomain: 'gorillas', displayName: 'Gorillas' },
  { slug: 'ada-health', subdomain: 'ada-health', displayName: 'Ada Health' },
  { slug: 'messagebird', subdomain: 'messagebird', displayName: 'MessageBird' },
  { slug: 'mollie', subdomain: 'mollie', displayName: 'Mollie' },
  { slug: 'adyen', subdomain: 'adyen', displayName: 'Adyen' },
  { slug: 'booking', subdomain: 'booking', displayName: 'Booking.com' },
  { slug: 'trivago', subdomain: 'trivago', displayName: 'Trivago' },
  { slug: 'hellofresh', subdomain: 'hellofresh', displayName: 'HelloFresh' },
  { slug: 'delivery-hero', subdomain: 'delivery-hero', displayName: 'Delivery Hero' },
  { slug: 'zalando', subdomain: 'zalando', displayName: 'Zalando' },
];

export async function scrapePersonio(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      // Try the JSON search endpoint first
      const url = `https://${company.subdomain}.jobs.personio.de/search.json`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        // Fallback: try XML feed
        const xmlUrl = `https://${company.subdomain}.jobs.personio.de/xml`;
        const xmlResp = await fetch(xmlUrl, {
          headers: { 'User-Agent': 'CareerOps/1.0', 'Accept': 'application/xml' },
          signal: AbortSignal.timeout(15000),
        });

        if (xmlResp.ok) {
          const xmlText = await xmlResp.text();
          parsePersonioXml(xmlText, company, searchTerms, locationFilters, jobs);
        }
        continue;
      }

      const data = await response.json();
      const postings = data.positions || data.jobs || (Array.isArray(data) ? data : []);
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.name || posting.title || '';
        const locationName = posting.office || posting.location || '';
        const descText = (posting.jobDescription || posting.description || '').toLowerCase();

        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        const isRemote = /remote|anywhere|distributed/i.test(locationName) ||
          /remote/i.test(title) ||
          /remote/i.test(descText) ||
          posting.schedule === 'remote';

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        let salary = null;
        const salaryMatch = descText.match(/€[\d.,]+(?:\s*-\s*€[\d.,]+)?|\$[\d,]+(?:\s*-\s*\$[\d,]+)?/);
        if (salaryMatch) salary = salaryMatch[0];

        const jobUrl = posting.url || `https://${company.subdomain}.jobs.personio.de/job/${posting.id}`;

        jobs.push({
          title,
          company: company.displayName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.jobDescription || posting.description || '').slice(0, 5000),
          url: jobUrl,
          salary,
          job_type: posting.schedule || posting.employmentType || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'personio',
          ats_job_id: `ps-${company.slug}-${posting.id || posting.positionId}`,
          company_slug: company.slug,
          department: posting.department || posting.subcompany || null,
          posted_at: posting.createdAt || null,
        });
      }
    } catch (err) {
      errors.push({ company: company.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'personio' };
}

function parsePersonioXml(xml, company, searchTerms, locationFilters, jobs) {
  // Simple XML parser for Personio job feed
  const positionRegex = /<position>([\s\S]*?)<\/position>/gi;
  let match;

  while ((match = positionRegex.exec(xml)) !== null) {
    const posXml = match[1];
    const getField = (field) => {
      const m = posXml.match(new RegExp(`<${field}>([\\s\\S]*?)<\\/${field}>`, 'i'));
      return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : '';
    };

    const title = getField('name');
    const locationName = getField('office');
    const description = getField('jobDescription') || getField('description');
    const id = getField('id');

    const titleLower = title.toLowerCase();
    const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
      titleLower.includes(term.toLowerCase())
    );
    if (!matchesTerm) continue;

    const isRemote = /remote|anywhere|distributed/i.test(locationName) ||
      /remote/i.test(title);

    const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
      locationName.toLowerCase().includes(loc.toLowerCase())
    ) || isRemote;
    if (!matchesLocation) continue;

    jobs.push({
      title,
      company: company.displayName,
      location: locationName || (isRemote ? 'Remote' : 'Unknown'),
      description: stripHtml(description).slice(0, 5000),
      url: `https://${company.subdomain}.jobs.personio.de/job/${id}`,
      salary: null,
      job_type: getField('schedule') || 'full-time',
      remote: isRemote ? 1 : 0,
      ats_source: 'personio',
      ats_job_id: `ps-${company.slug}-${id}`,
      company_slug: company.slug,
      department: getField('department') || null,
      posted_at: getField('createdAt') || null,
    });
  }
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
