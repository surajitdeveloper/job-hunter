/**
 * Lever ATS Scraper
 * API: https://api.lever.co/v0/postings/{company}
 * Site: jobs.lever.co
 */

const KNOWN_COMPANIES = [
  'netflix', 'twitch', 'palantir', 'coursera', 'gusto',
  'flexport', 'benchling', 'notion', 'airtable', 'figma',
  'watershed', 'anyscale', 'modal', 'replit', 'railway',
  'planetscale', 'neon', 'temporal', 'prefect', 'dagster',
  'dbt-labs', 'airbyte', 'meltano', 'rudderstack', 'segment',
  'amplitude', 'mixpanel', 'heap', 'fullstory', 'hotjar',
  'postman', 'insomnia', 'stoplight', 'readme', 'gitbook',
  'linear', 'shortcut', 'asana', 'monday', 'clickup',
];

export async function scrapeLever(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      const url = `https://api.lever.co/v0/postings/${company}?mode=json`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'CareerOps/1.0' },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const postings = await response.json();
      if (!Array.isArray(postings) || postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.text || '';
        const locationName = posting.categories?.location || '';
        const commitment = posting.categories?.commitment || '';
        const team = posting.categories?.team || '';
        const descText = (posting.descriptionPlain || posting.description || '').toLowerCase();

        // Filter by search terms
        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );

        if (!matchesTerm) continue;

        // Check remote
        const isRemote = /remote|anywhere|distributed/i.test(locationName) ||
          /remote|anywhere|distributed/i.test(commitment) ||
          /remote|anywhere|distributed/i.test(descText);

        // Filter by location
        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;

        if (!matchesLocation) continue;

        // Extract salary
        let salary = null;
        const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?/);
        if (salaryMatch) salary = salaryMatch[0];

        jobs.push({
          title,
          company: formatCompanyName(company),
          location: locationName,
          description: (posting.descriptionPlain || stripHtml(posting.description || '')).slice(0, 5000),
          url: posting.hostedUrl || `https://jobs.lever.co/${company}/${posting.id}`,
          salary,
          job_type: commitment?.toLowerCase() || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'lever',
          ats_job_id: `lv-${company}-${posting.id}`,
          company_slug: company,
          department: team || null,
          posted_at: posting.createdAt ? new Date(posting.createdAt).toISOString() : null,
        });
      }
    } catch (err) {
      errors.push({ company, error: err.message });
    }
  }

  return { jobs, errors, source: 'lever' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
