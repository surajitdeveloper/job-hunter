/**
 * Teamtailor ATS Scraper
 * API: https://{company}.teamtailor.com/api/v1/jobs (or career site JSON)
 * Site: teamtailor.com
 * Note: Teamtailor career pages expose a public JSON feed endpoint
 */

const KNOWN_COMPANIES = [
  { slug: 'spotify', subdomain: 'spotify', displayName: 'Spotify' },
  { slug: 'klarna', subdomain: 'klarna', displayName: 'Klarna' },
  { slug: 'northvolt', subdomain: 'northvolt', displayName: 'Northvolt' },
  { slug: 'epidemic-sound', subdomain: 'epidemic-sound', displayName: 'Epidemic Sound' },
  { slug: 'kahoot', subdomain: 'kahoot', displayName: 'Kahoot!' },
  { slug: 'pleo', subdomain: 'pleo', displayName: 'Pleo' },
  { slug: 'trustly', subdomain: 'trustly', displayName: 'Trustly' },
  { slug: 'bambora', subdomain: 'bambora', displayName: 'Bambora' },
  { slug: 'tink', subdomain: 'tink', displayName: 'Tink' },
  { slug: 'mentimeter', subdomain: 'mentimeter', displayName: 'Mentimeter' },
  { slug: 'funnel', subdomain: 'funnel', displayName: 'Funnel' },
  { slug: 'detectify', subdomain: 'detectify', displayName: 'Detectify' },
  { slug: 'hemnet', subdomain: 'hemnet', displayName: 'Hemnet' },
  { slug: 'storytel', subdomain: 'storytel', displayName: 'Storytel' },
  { slug: 'voi', subdomain: 'voi', displayName: 'Voi' },
  { slug: 'wolt', subdomain: 'wolt', displayName: 'Wolt' },
  { slug: 'bolt', subdomain: 'bolt', displayName: 'Bolt' },
  { slug: 'wise', subdomain: 'wise', displayName: 'Wise' },
  { slug: 'revolut', subdomain: 'revolut', displayName: 'Revolut' },
  { slug: 'n26', subdomain: 'n26', displayName: 'N26' },
];

export async function scrapeTeamtailor(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      // Teamtailor exposes job listings via a JSON endpoint on career sites
      const url = `https://career.${company.subdomain}.com/jobs?format=json`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        // Try alternate URL patterns
        const altUrl = `https://${company.subdomain}.teamtailor.com/jobs?format=json`;
        const altResponse = await fetch(altUrl, {
          headers: { 'User-Agent': 'CareerOps/1.0', 'Accept': 'application/json' },
          signal: AbortSignal.timeout(15000),
        });
        if (!altResponse.ok) continue;

        const altData = await altResponse.json();
        processTeamtailorData(altData, company, searchTerms, locationFilters, jobs);
        continue;
      }

      const data = await response.json();
      processTeamtailorData(data, company, searchTerms, locationFilters, jobs);
    } catch (err) {
      errors.push({ company: company.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'teamtailor' };
}

function processTeamtailorData(data, company, searchTerms, locationFilters, jobs) {
  const postings = data.jobs || data.data || (Array.isArray(data) ? data : []);
  if (postings.length === 0) return;

  for (const posting of postings) {
    // Handle both Teamtailor API v1 format and career page format
    const attrs = posting.attributes || posting;
    const title = attrs.title || attrs.name || '';
    const locationName = attrs.location || '';
    const descText = (attrs.body || attrs.pitch || attrs.description || '').toLowerCase();

    const titleLower = title.toLowerCase();
    const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
      titleLower.includes(term.toLowerCase())
    );
    if (!matchesTerm) return;

    const isRemote = attrs.remote || attrs['remote-status'] === 'fully' ||
      /remote|anywhere|distributed/i.test(locationName) ||
      /remote/i.test(title) ||
      /remote/i.test(descText);

    const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
      locationName.toLowerCase().includes(loc.toLowerCase())
    ) || isRemote;
    if (!matchesLocation) return;

    let salary = null;
    const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?|€[\d,]+(?:\s*-\s*€[\d,]+)?/);
    if (salaryMatch) salary = salaryMatch[0];

    const jobUrl = posting.links?.['careersite-job-url'] || attrs.url ||
      `https://career.${company.subdomain}.com/jobs/${posting.id}`;

    jobs.push({
      title,
      company: company.displayName,
      location: locationName || (isRemote ? 'Remote' : 'Unknown'),
      description: stripHtml(attrs.body || attrs.pitch || attrs.description || '').slice(0, 5000),
      url: jobUrl,
      salary,
      job_type: attrs['employment-type'] || attrs.employmentType || 'full-time',
      remote: isRemote ? 1 : 0,
      ats_source: 'teamtailor',
      ats_job_id: `tt-${company.slug}-${posting.id || Math.random().toString(36).slice(2)}`,
      company_slug: company.slug,
      department: attrs.department || null,
      posted_at: attrs['created-at'] || attrs.createdAt || null,
    });
  }
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
