/**
 * JazzHR ATS Scraper
 * API: https://app.jazz.co/widgets/basic/create/{api_key}
 * API v2: https://{company}.applytojob.com/apply/jobs
 * Site: jazzhr.com
 * Note: JazzHR provides public job board feeds via their apply subdomain
 */

const KNOWN_COMPANIES = [
  'buffer', 'dribbble', 'convertkit', 'basecamp', 'ghost',
  'notion', 'coda', 'pitch', 'miro', 'whimsical',
  'tldraw', 'excalidraw', 'storybook', 'chromatic',
  'launchdarkly', 'flagsmith', 'unleash', 'optimizely',
  'contentful', 'sanity', 'strapi', 'prismic', 'storyblok',
  'algolia', 'meilisearch', 'typesense', 'elastic',
  'postmark', 'mailgun', 'sendgrid', 'sparkpost',
  'twilio', 'vonage', 'plivo', 'messagebird',
];

export async function scrapeJazzhr(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      // JazzHR uses applytojob.com subdomain for public feeds
      const url = `https://${company}.applytojob.com/apply/jobs`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json, text/html',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        // JSON response
        const data = await response.json();
        const postings = Array.isArray(data) ? data : (data.jobs || []);
        if (postings.length === 0) continue;

        for (const posting of postings) {
          const title = posting.title || '';
          const locationName = [posting.city, posting.state, posting.country_id]
            .filter(Boolean).join(', ');
          const descText = (posting.description || '').toLowerCase();

          const titleLower = title.toLowerCase();
          const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
            titleLower.includes(term.toLowerCase())
          );
          if (!matchesTerm) continue;

          const isRemote = /remote|anywhere|distributed/i.test(locationName) ||
            /remote/i.test(title) ||
            /remote/i.test(descText);

          const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
            locationName.toLowerCase().includes(loc.toLowerCase())
          ) || isRemote;
          if (!matchesLocation) continue;

          let salary = null;
          const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?/);
          if (salaryMatch) salary = salaryMatch[0];

          jobs.push({
            title,
            company: formatCompanyName(company),
            location: locationName || (isRemote ? 'Remote' : 'Unknown'),
            description: stripHtml(posting.description || '').slice(0, 5000),
            url: posting.url || posting.board_url || `https://${company}.applytojob.com/apply/${posting.id || posting.board_code}`,
            salary,
            job_type: posting.type || 'full-time',
            remote: isRemote ? 1 : 0,
            ats_source: 'jazzhr',
            ats_job_id: `jz-${company}-${posting.id || posting.board_code}`,
            company_slug: company,
            department: posting.department || null,
            posted_at: posting.original_open_date || posting.send_to_job_boards || null,
          });
        }
      } else {
        // HTML response — parse job links
        const html = await response.text();
        const jobRegex = /<a[^>]*href="(\/apply\/[^"]+)"[^>]*>\s*<[^>]*class="[^"]*job-title[^"]*"[^>]*>([^<]+)<\/a>/gi;

        let match;
        while ((match = jobRegex.exec(html)) !== null) {
          const jobPath = match[1];
          const title = match[2].trim();

          const titleLower = title.toLowerCase();
          const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
            titleLower.includes(term.toLowerCase())
          );
          if (!matchesTerm) continue;

          const isRemote = /remote/i.test(title);

          jobs.push({
            title,
            company: formatCompanyName(company),
            location: isRemote ? 'Remote' : 'Unknown',
            description: title,
            url: `https://${company}.applytojob.com${jobPath}`,
            salary: null,
            job_type: 'full-time',
            remote: isRemote ? 1 : 0,
            ats_source: 'jazzhr',
            ats_job_id: `jz-${company}-${jobPath.split('/').pop()}`,
            company_slug: company,
            department: null,
            posted_at: null,
          });
        }
      }
    } catch (err) {
      errors.push({ company, error: err.message });
    }
  }

  return { jobs, errors, source: 'jazzhr' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
