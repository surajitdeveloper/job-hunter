/**
 * Recruitee ATS Scraper
 * API: https://{company}.recruitee.com/api/offers/
 * Site: recruitee.com
 * Note: Recruitee provides a well-documented public API for career pages
 */

const KNOWN_COMPANIES = [
  'hotjar', 'toggl', 'mural', 'buffer', 'doist',
  'pitch', 'whimsical', 'miro', 'lucid', 'figma',
  'convertkit', 'mailchimp', 'activecampaign', 'drip',
  'intercom', 'crisp', 'tawk', 'helpscout', 'freshdesk',
  'pipedrive', 'close', 'copper', 'streak', 'folk',
  'notion', 'coda', 'airtable', 'smartsheet', 'monday',
  'github', 'gitlab', 'bitbucket', 'sourcegraph', 'codeberg',
  'vercel', 'netlify', 'cloudflare', 'fastly', 'bunny',
  'supabase', 'firebase', 'appwrite', 'convex', 'neon',
];

export async function scrapeRecruitee(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      const url = `https://${company}.recruitee.com/api/offers/`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const postings = data.offers || data.jobs || (Array.isArray(data) ? data : []);
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.title || '';
        const locationName = posting.location || posting.city || '';
        const descText = (posting.description || '').toLowerCase();

        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        const isRemote = posting.remote ||
          /remote|anywhere|distributed/i.test(locationName) ||
          /remote/i.test(title) ||
          /remote/i.test(descText);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        // Extract salary from description
        let salary = null;
        if (posting.min_salary && posting.max_salary) {
          const currency = posting.salary_currency || '$';
          salary = `${currency}${posting.min_salary.toLocaleString()} - ${currency}${posting.max_salary.toLocaleString()}`;
        } else {
          const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?|€[\d,]+(?:\s*-\s*€[\d,]+)?/);
          if (salaryMatch) salary = salaryMatch[0];
        }

        const jobUrl = posting.careers_url || posting.url ||
          `https://${company}.recruitee.com/o/${posting.slug || posting.id}`;

        jobs.push({
          title,
          company: posting.company_name || formatCompanyName(company),
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.description || '').slice(0, 5000),
          url: jobUrl,
          salary,
          job_type: posting.employment_type_code || posting.position_type || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'recruitee',
          ats_job_id: `rc-${company}-${posting.id || posting.slug}`,
          company_slug: company,
          department: posting.department || posting.category || null,
          posted_at: posting.published_at || posting.created_at || null,
        });
      }
    } catch (err) {
      errors.push({ company, error: err.message });
    }
  }

  return { jobs, errors, source: 'recruitee' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
