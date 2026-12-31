/**
 * Workable ATS Scraper
 * API: https://apply.workable.com/api/v1/widget/accounts/{subdomain}
 * Site: apply.workable.com
 */

const KNOWN_ACCOUNTS = [
  'mural', 'toggl', 'doist', 'buffer', 'hotjar', 'zapier',
  'automattic', 'gitlab', 'wikimedia', 'mozilla', 'canonical',
  'elastic', 'suse', 'percona', 'mariadb', 'crate-io',
  'redpanda-data', 'materialize', 'timescale', 'questdb',
  'influxdata', 'clickhouse', 'cockroach-labs', 'yugabyte',
  'fauna', 'hasura', 'prisma', 'edgedb',
];

export async function scrapeWorkable(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const account of KNOWN_ACCOUNTS) {
    try {
      const url = `https://apply.workable.com/api/v1/widget/accounts/${account}`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const postings = data.jobs || [];
      if (postings.length === 0) continue;

      const companyName = data.name || formatCompanyName(account);

      for (const posting of postings) {
        const title = posting.title || '';
        const locationName = [posting.city, posting.state, posting.country]
          .filter(Boolean).join(', ');
        const descText = (posting.description || '').toLowerCase();

        // Filter by search terms
        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );

        if (!matchesTerm) continue;

        // Check remote
        const isRemote = posting.telecommuting ||
          /remote|anywhere|distributed/i.test(locationName) ||
          /remote|anywhere|distributed/i.test(title);

        // Filter by location
        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;

        if (!matchesLocation) continue;

        jobs.push({
          title,
          company: companyName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.description || '').slice(0, 5000),
          url: posting.url || `https://apply.workable.com/${account}/j/${posting.shortcode}/`,
          salary: null,
          job_type: posting.employment_type || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'workable',
          ats_job_id: `wk-${account}-${posting.shortcode || posting.id}`,
          company_slug: account,
          department: posting.department || null,
          posted_at: posting.published_on || posting.created_at || null,
        });
      }
    } catch (err) {
      errors.push({ account, error: err.message });
    }
  }

  return { jobs, errors, source: 'workable' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
