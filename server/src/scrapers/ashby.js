/**
 * Ashby ATS Scraper
 * API: https://api.ashbyhq.com/posting-api/job-board/{org}
 * Site: jobs.ashbyhq.com
 */

const KNOWN_ORGS = [
  'ramp', 'notion', 'linear', 'vercel', 'retool', 'loom',
  'mercury', 'deel', 'lattice', 'vanta', 'ironclad', 'launchdarkly',
  'snyk', 'grafana', 'supabase', 'planetscale', 'railway',
  'resend', 'cal', 'dub', 'tinybird', 'inngest', 'trigger',
  'clerk', 'stytch', 'workos', 'propel', 'stigg',
  'posthog', 'highlight', 'openreplay', 'zipy',
];

export async function scrapeAshby(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const org of KNOWN_ORGS) {
    try {
      const url = `https://api.ashbyhq.com/posting-api/job-board/${org}`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'CareerOps/1.0' },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const postings = data.jobs || [];
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.title || '';
        const locationName = posting.location || posting.locationName || '';
        const descText = (posting.descriptionPlain || posting.description || '').toLowerCase();

        // Filter by search terms
        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );

        if (!matchesTerm) continue;

        // Check remote
        const isRemote = posting.isRemote ||
          /remote|anywhere|distributed/i.test(locationName) ||
          /remote|anywhere|distributed/i.test(descText);

        // Filter by location
        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;

        if (!matchesLocation) continue;

        // Extract salary
        let salary = null;
        if (posting.compensationTierSummary) {
          salary = posting.compensationTierSummary;
        } else {
          const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?/);
          if (salaryMatch) salary = salaryMatch[0];
        }

        const department = posting.department || posting.team || null;

        jobs.push({
          title,
          company: formatCompanyName(org),
          location: locationName,
          description: (posting.descriptionPlain || stripHtml(posting.descriptionHtml || posting.description || '')).slice(0, 5000),
          url: posting.jobUrl || posting.applyUrl || `https://jobs.ashbyhq.com/${org}/${posting.id}`,
          salary,
          job_type: posting.employmentType || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'ashby',
          ats_job_id: `ab-${org}-${posting.id}`,
          company_slug: org,
          department,
          posted_at: posting.publishedAt || posting.createdAt || null,
        });
      }
    } catch (err) {
      errors.push({ org, error: err.message });
    }
  }

  return { jobs, errors, source: 'ashby' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
