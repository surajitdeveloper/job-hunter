/**
 * BambooHR ATS Scraper
 * API: https://{company}.bamboohr.com/careers/list
 * Site: bamboohr.com
 * Note: BambooHR exposes a JSON endpoint for public career pages
 */

const KNOWN_COMPANIES = [
  'quora', 'grammarly', 'asana', 'postman', 'sketch',
  'zapier', 'basecamp', 'envoy', 'lattice', 'culture-amp',
  'lever', 'greenhouse', 'gusto', 'justworks', 'namely',
  'bamboohr', 'paycor', 'hibob', 'personio', 'deel',
  'remote', 'oyster', 'velocity-global', 'deel', 'papaya-global',
  'sapling', 'workday', 'rippling', 'finch',
  'lucid', 'miro', 'figma', 'invision', 'abstract',
  'hotjar', 'mixpanel', 'amplitude', 'fullstory', 'heap',
];

export async function scrapeBamboohr(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      // BambooHR JSON API for career listings
      const url = `https://${company}.bamboohr.com/careers/list`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const postings = data.result || [];
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.jobOpeningName || '';
        const locationName = [posting.location?.city, posting.location?.state, posting.location?.country]
          .filter(Boolean).join(', ');
        const department = posting.departmentLabel || null;

        // Filter by search terms
        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        // Check remote
        const isRemote = /remote|anywhere|distributed/i.test(locationName) ||
          /remote/i.test(title) ||
          posting.isRemote;

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        // Extract salary
        let salary = null;
        if (posting.minimumSalary && posting.maximumSalary) {
          salary = `$${posting.minimumSalary.toLocaleString()} - $${posting.maximumSalary.toLocaleString()}`;
        }

        jobs.push({
          title,
          company: formatCompanyName(company),
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: posting.jobDescription || stripHtml(posting.description || title).slice(0, 5000),
          url: `https://${company}.bamboohr.com/careers/${posting.id}`,
          salary,
          job_type: posting.employmentStatusLabel || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'bamboohr',
          ats_job_id: `bh-${company}-${posting.id}`,
          company_slug: company,
          department,
          posted_at: posting.dateCreated || posting.postingDate || null,
        });
      }
    } catch (err) {
      errors.push({ company, error: err.message });
    }
  }

  return { jobs, errors, source: 'bamboohr' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
