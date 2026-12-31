/**
 * Jobvite ATS Scraper
 * API: https://jobs.jobvite.com/api/v2/job?c={companyId}
 * Site: jobvite.com, jobs.jobvite.com
 * Note: Jobvite has public JSON feeds for company career pages
 */

const KNOWN_COMPANIES = [
  { slug: 'linkedin', companyId: 'qAX9VfwV', displayName: 'LinkedIn' },
  { slug: 'zendesk', companyId: 'qBh9Vfwe', displayName: 'Zendesk' },
  { slug: 'twilio', companyId: 'q8b9VfwO', displayName: 'Twilio' },
  { slug: 'unity', companyId: 'qm69Vfwv', displayName: 'Unity' },
  { slug: 'zillow', companyId: 'qD09Vfwl', displayName: 'Zillow' },
  { slug: 'roku', companyId: 'qBT9VfwD', displayName: 'Roku' },
  { slug: 'fortinet', companyId: 'q4b9Vfwk', displayName: 'Fortinet' },
  { slug: 'etsy', companyId: 'qz39VfwS', displayName: 'Etsy' },
  { slug: 'wish', companyId: 'qzh9Vfw0', displayName: 'Wish' },
  { slug: 'peloton', companyId: 'q8E9Vfwe', displayName: 'Peloton' },
  { slug: 'flexport', companyId: 'qz39VfwT', displayName: 'Flexport' },
  { slug: 'marqeta', companyId: 'qzN9Vfwy', displayName: 'Marqeta' },
  { slug: 'autodesk', companyId: 'qAn9VfwO', displayName: 'Autodesk' },
  { slug: 'pagerduty', companyId: 'qkv9VfwD', displayName: 'PagerDuty' },
  { slug: 'coursera', companyId: 'qAb9VfwT', displayName: 'Coursera' },
];

export async function scrapeJobvite(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      // Try the Jobvite API v2
      const url = `https://jobs.jobvite.com/api/v2/job?c=${company.companyId}&sc=0&p=0&s=20`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        // Fallback: try the company career page JSON
        const fallbackUrl = `https://jobs.jobvite.com/${company.slug}/jobs?page=1`;
        const fallbackResp = await fetch(fallbackUrl, {
          headers: { 'User-Agent': 'CareerOps/1.0', 'Accept': 'text/html' },
          signal: AbortSignal.timeout(15000),
        });

        if (!fallbackResp.ok) continue;

        const html = await fallbackResp.text();
        const jobMatches = html.matchAll(/<a[^>]*class="[^"]*jv-job-link[^"]*"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi);

        for (const m of jobMatches) {
          const jobUrl = m[1];
          const jobTitle = m[2].replace(/<[^>]*>/g, '').trim();
          if (!jobTitle) continue;

          const titleLower = jobTitle.toLowerCase();
          const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
            titleLower.includes(term.toLowerCase())
          );
          if (!matchesTerm) continue;

          const isRemote = /remote/i.test(jobTitle) || /remote/i.test(jobUrl);

          jobs.push({
            title: jobTitle,
            company: company.displayName,
            location: isRemote ? 'Remote' : 'Unknown',
            description: jobTitle,
            url: jobUrl.startsWith('http') ? jobUrl : `https://jobs.jobvite.com${jobUrl}`,
            salary: null,
            job_type: 'full-time',
            remote: isRemote ? 1 : 0,
            ats_source: 'jobvite',
            ats_job_id: `jv-${company.slug}-${jobUrl.split('/').pop() || Math.random().toString(36).slice(2)}`,
            company_slug: company.slug,
            department: null,
            posted_at: null,
          });
        }
        continue;
      }

      const data = await response.json();
      const postings = data.requisitions || [];

      for (const posting of postings) {
        const title = posting.title || '';
        const locationName = posting.location || '';
        const descText = (posting.description || posting.briefDescription || '').toLowerCase();

        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        const isRemote = /remote|anywhere|distributed/i.test(locationName) ||
          /remote/i.test(descText) ||
          /remote/i.test(title);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        let salary = null;
        const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?/);
        if (salaryMatch) salary = salaryMatch[0];

        jobs.push({
          title,
          company: company.displayName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.description || posting.briefDescription || '').slice(0, 5000),
          url: posting.detailUrl || posting.applyUrl || `https://jobs.jobvite.com/${company.slug}/job/${posting.eId}`,
          salary,
          job_type: posting.jobType || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'jobvite',
          ats_job_id: `jv-${company.slug}-${posting.eId || posting.id}`,
          company_slug: company.slug,
          department: posting.category || posting.department || null,
          posted_at: posting.postingDate || posting.datePosted || null,
        });
      }
    } catch (err) {
      errors.push({ company: company.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'jobvite' };
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
