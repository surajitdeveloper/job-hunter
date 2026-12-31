/**
 * Gusto ATS Scraper
 * Site: jobs.gusto.com
 * Note: Gusto provides job board hosting for its clients.
 * Uses public career page API endpoints.
 */

const KNOWN_COMPANIES = [
  'gusto', 'justworks', 'namely', 'bamboohr', 'paycor',
  'homebase', 'deputy', 'when-i-work', 'sling', 'connecteam',
  'zenefits', 'trinet', 'insperity', 'paychex', 'adp',
  'square', 'toast', 'clover', 'lightspeed', 'shopify',
  'bench', 'pilot', 'kruze', 'vanillasoft', 'freshbooks',
  'xero', 'quickbooks', 'wave', 'sage', 'zoho',
];

export async function scrapeGusto(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      const url = `https://jobs.gusto.com/api/v1/${company}/postings`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const postings = Array.isArray(data) ? data : (data.jobs || data.postings || data.results || []);
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.title || posting.name || '';
        const locationName = posting.location || posting.locationName || '';
        const descText = (posting.description || '').toLowerCase();

        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        const isRemote = posting.remote || posting.isRemote ||
          /remote|anywhere|distributed/i.test(locationName) ||
          /remote/i.test(title) ||
          /remote/i.test(descText);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        let salary = null;
        if (posting.salary || posting.compensation) {
          salary = posting.salary || posting.compensation;
        } else {
          const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?/);
          if (salaryMatch) salary = salaryMatch[0];
        }

        jobs.push({
          title,
          company: posting.companyName || formatCompanyName(company),
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.description || '').slice(0, 5000),
          url: posting.url || posting.applyUrl || `https://jobs.gusto.com/${company}/${posting.id || posting.slug}`,
          salary,
          job_type: posting.employmentType || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'gusto',
          ats_job_id: `gs-${company}-${posting.id || posting.slug}`,
          company_slug: company,
          department: posting.department || posting.team || null,
          posted_at: posting.publishedAt || posting.createdAt || null,
        });
      }
    } catch (err) {
      errors.push({ company, error: err.message });
    }
  }

  return { jobs, errors, source: 'gusto' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
