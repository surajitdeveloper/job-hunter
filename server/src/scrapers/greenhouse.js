/**
 * Greenhouse ATS Scraper
 * API: https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs
 * Sites: job-boards.greenhouse.io, boards.greenhouse.io
 */

const KNOWN_BOARDS = [
  'discord', 'stripe', 'airbnb', 'coinbase', 'figma', 'notion',
  'databricks', 'plaid', 'ramp', 'brex', 'anduril', 'rippling',
  'scale', 'anthropic', 'openai', 'vercel', 'netlify', 'supabase',
  'linear', 'retool', 'loom', 'postman', 'grafana', 'hashicorp',
  'twilio', 'cloudflare', 'datadog', 'elastic', 'mongodb', 'cockroachlabs',
  'snyk', 'sentry', 'launchdarkly', 'contentful', 'algolia',
  'airtable', 'miro', 'canva', 'webflow', 'framer',
];

export async function scrapeGreenhouse(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const board of KNOWN_BOARDS) {
    try {
      const url = `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'CareerOps/1.0' },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      if (!data.jobs || data.jobs.length === 0) continue;

      for (const job of data.jobs) {
        const title = job.title || '';
        const locationName = job.location?.name || '';
        const content = (job.content || '').toLowerCase();

        // Filter by search terms
        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );

        if (!matchesTerm) continue;

        // Check remote
        const isRemote = /remote|anywhere|distributed/i.test(locationName) ||
          /remote|anywhere|distributed/i.test(content);

        // Filter by location
        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;

        if (!matchesLocation) continue;

        // Extract salary if available
        let salary = null;
        const salaryMatch = content.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?(?:\s*(?:per year|annually|\/yr|\/year))?/i);
        if (salaryMatch) salary = salaryMatch[0];

        jobs.push({
          title,
          company: board.charAt(0).toUpperCase() + board.slice(1),
          location: locationName,
          description: stripHtml(job.content || ''),
          url: job.absolute_url || `https://boards.greenhouse.io/${board}/jobs/${job.id}`,
          salary,
          job_type: detectJobType(title, content),
          remote: isRemote ? 1 : 0,
          ats_source: 'greenhouse',
          ats_job_id: `gh-${board}-${job.id}`,
          company_slug: board,
          department: job.departments?.[0]?.name || null,
          posted_at: job.updated_at || job.created_at || null,
        });
      }
    } catch (err) {
      errors.push({ board, error: err.message });
    }
  }

  return { jobs, errors, source: 'greenhouse' };
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 5000);
}

function detectJobType(title, content) {
  const t = (title + ' ' + content).toLowerCase();
  if (t.includes('intern')) return 'internship';
  if (t.includes('contract') || t.includes('freelance')) return 'contract';
  if (t.includes('part-time') || t.includes('part time')) return 'part-time';
  return 'full-time';
}
