/**
 * Pinpoint ATS Scraper
 * API: https://{company}.pinpointhq.com/postings.json
 * Site: pinpointhq.com
 * Note: Pinpoint provides a clean public JSON API for career pages
 */

const KNOWN_COMPANIES = [
  'hotjar', 'toggl', 'doist', 'buffer', 'mural',
  'convertkit', 'ghost', 'carrd', 'fathom', 'plausible',
  'simple-analytics', 'pirsch', 'umami',
  'linear', 'height', 'plane', 'huly',
  'cal-com', 'savvycal', 'reclaim', 'clockwise',
  'remote', 'oyster', 'deel', 'papaya-global',
  'posthog', 'june', 'koala', 'bucket',
  'clerk', 'auth0', 'stytch', 'fusionauth',
  'resend', 'postmark', 'loops', 'customer-io',
];

export async function scrapePinpoint(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      const url = `https://${company}.pinpointhq.com/postings.json`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const postings = data.data || data.postings || (Array.isArray(data) ? data : []);
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const attrs = posting.attributes || posting;
        const title = attrs.title || attrs.name || '';
        const locationName = attrs.location_name || attrs.location || '';
        const descText = (attrs.description || attrs.content || '').toLowerCase();

        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        const isRemote = attrs.remote ||
          /remote|anywhere|distributed/i.test(locationName) ||
          /remote/i.test(title) ||
          /remote/i.test(descText);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        let salary = null;
        if (attrs.salary_range) {
          salary = attrs.salary_range;
        } else {
          const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?/);
          if (salaryMatch) salary = salaryMatch[0];
        }

        const jobUrl = attrs.url || `https://${company}.pinpointhq.com/postings/${posting.id || attrs.slug}`;

        jobs.push({
          title,
          company: attrs.company_name || formatCompanyName(company),
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(attrs.description || attrs.content || '').slice(0, 5000),
          url: jobUrl,
          salary,
          job_type: attrs.employment_type || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'pinpoint',
          ats_job_id: `pp-${company}-${posting.id || attrs.slug}`,
          company_slug: company,
          department: attrs.department || attrs.team || null,
          posted_at: attrs.published_at || attrs.created_at || null,
        });
      }
    } catch (err) {
      errors.push({ company, error: err.message });
    }
  }

  return { jobs, errors, source: 'pinpoint' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
