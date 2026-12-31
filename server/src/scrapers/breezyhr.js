/**
 * Breezy HR ATS Scraper
 * API: https://{company}.breezy.hr/json
 * Site: breezy.hr
 * Note: Breezy HR provides a simple JSON endpoint for public career pages
 */

const KNOWN_COMPANIES = [
  'canva', 'toggl', 'doist', 'clockify', 'harvest',
  'everhour', 'hubstaff', 'time-doctor', 'rescuetime',
  'basecamp', 'monday', 'clickup', 'notion', 'coda',
  'airtable', 'smartsheet', 'wrike', 'teamwork',
  'freshworks', 'zoho', 'pipedrive', 'close',
  'convertkit', 'mailchimp', 'activecampaign', 'drip',
  'intercom', 'drift', 'crisp', 'tawk', 'zendesk',
  'helpscout', 'freshdesk', 'kayako', 'groove',
];

export async function scrapeBreezyhr(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      const url = `https://${company}.breezy.hr/json`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const postings = await response.json();
      if (!Array.isArray(postings) || postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.name || '';
        const locationName = [posting.location?.city, posting.location?.state, posting.location?.country]
          .filter(Boolean).join(', ');
        const descText = (posting.description || '').toLowerCase();

        // Filter by search terms
        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        // Check remote
        const isRemote = posting.location?.is_remote ||
          /remote|anywhere|distributed/i.test(locationName) ||
          /remote/i.test(title);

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
          company: posting.company?.name || formatCompanyName(company),
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.description || '').slice(0, 5000),
          url: posting.url || `https://${company}.breezy.hr/p/${posting.friendly_id || posting.id}`,
          salary,
          job_type: posting.type?.name || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'breezyhr',
          ats_job_id: `bz-${company}-${posting.id || posting.friendly_id}`,
          company_slug: company,
          department: posting.department || posting.category?.name || null,
          posted_at: posting.published_date || posting.created_date || null,
        });
      }
    } catch (err) {
      errors.push({ company, error: err.message });
    }
  }

  return { jobs, errors, source: 'breezyhr' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
