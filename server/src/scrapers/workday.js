/**
 * Workday ATS Scraper
 * API: https://{company}.wd5.myworkdayjobs.com/wday/cxs/{company}/{site}/jobs
 * Site: myworkdayjobs.com
 * Note: Workday uses an undocumented internal API for career pages
 */

const KNOWN_COMPANIES = [
  // Format: { slug, subdomain, site, displayName }
  { slug: 'amazon', subdomain: 'amazon', wdInstance: 'wd5', site: 'AmazonNew', displayName: 'Amazon' },
  { slug: 'salesforce', subdomain: 'salesforce', wdInstance: 'wd5', site: 'External', displayName: 'Salesforce' },
  { slug: 'adobe', subdomain: 'adobe', wdInstance: 'wd5', site: 'external_experienced', displayName: 'Adobe' },
  { slug: 'vmware', subdomain: 'vmware', wdInstance: 'wd1', site: 'VMware', displayName: 'VMware' },
  { slug: 'nvidia', subdomain: 'nvidia', wdInstance: 'wd5', site: 'NVIDIAExternalCareerSite', displayName: 'NVIDIA' },
  { slug: 'paypal', subdomain: 'paypal', wdInstance: 'wd1', site: 'jobs', displayName: 'PayPal' },
  { slug: 'intuit', subdomain: 'intuit', wdInstance: 'wd1', site: 'Intuit', displayName: 'Intuit' },
  { slug: 'servicenow', subdomain: 'servicenow', wdInstance: 'wd1', site: 'Careers', displayName: 'ServiceNow' },
  { slug: 'uber', subdomain: 'uber', wdInstance: 'wd5', site: 'uberCareers', displayName: 'Uber' },
  { slug: 'spotify', subdomain: 'spotify', wdInstance: 'wd5', site: 'Spotify', displayName: 'Spotify' },
  { slug: 'zillow', subdomain: 'zillow', wdInstance: 'wd5', site: 'ZillowCareers', displayName: 'Zillow' },
  { slug: 'docusign', subdomain: 'docusign', wdInstance: 'wd5', site: 'Docusign', displayName: 'DocuSign' },
  { slug: 'fox', subdomain: 'fox', wdInstance: 'wd1', site: 'ExternalCareers', displayName: 'Fox Corporation' },
  { slug: 'generalmills', subdomain: 'generalmills', wdInstance: 'wd5', site: 'GeneralMills', displayName: 'General Mills' },
  { slug: 'gap', subdomain: 'gap', wdInstance: 'wd5', site: 'GapInc', displayName: 'Gap Inc' },
  { slug: 'target', subdomain: 'target', wdInstance: 'wd5', site: 'targetcareers', displayName: 'Target' },
  { slug: 'visa', subdomain: 'visa', wdInstance: 'wd5', site: 'Visa', displayName: 'Visa' },
  { slug: 'mastercard', subdomain: 'mastercard', wdInstance: 'wd1', site: 'CareersApply', displayName: 'Mastercard' },
  { slug: 'dell', subdomain: 'dell', wdInstance: 'wd1', site: 'ExternalNonPublic', displayName: 'Dell' },
  { slug: 'hp', subdomain: 'hp', wdInstance: 'wd5', site: 'ExternalCareerSite', displayName: 'HP' },
];

export async function scrapeWorkday(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      const baseUrl = `https://${company.subdomain}.${company.wdInstance}.myworkdayjobs.com/wday/cxs/${company.subdomain}/${company.site}/jobs`;

      // Workday uses a POST request with search params
      const searchPayload = {
        appliedFacets: {},
        limit: 20,
        offset: 0,
        searchText: searchTerms.length > 0 ? searchTerms[0] : 'engineer',
      };

      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        body: JSON.stringify(searchPayload),
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const postings = data.jobPostings || [];
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.title || '';
        const locationName = posting.locationsText || posting.bulletFields?.join(', ') || '';
        const descText = (title + ' ' + locationName).toLowerCase();

        // Filter by search terms
        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );

        if (!matchesTerm) continue;

        // Check remote
        const isRemote = /remote|anywhere|distributed|work from home|wfh/i.test(locationName) ||
          /remote|anywhere|distributed/i.test(title);

        // Filter by location
        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;

        if (!matchesLocation) continue;

        const externalPath = posting.externalPath || '';
        const jobUrl = `https://${company.subdomain}.${company.wdInstance}.myworkdayjobs.com/en-US/${company.site}${externalPath}`;

        jobs.push({
          title,
          company: company.displayName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: posting.descriptionText || stripHtml(posting.description || title).slice(0, 5000),
          url: jobUrl,
          salary: null,
          job_type: posting.timeType || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'workday',
          ats_job_id: `wd-${company.slug}-${posting.bulletFields?.[0] || posting.externalPath || Math.random().toString(36).slice(2)}`,
          company_slug: company.slug,
          department: null,
          posted_at: posting.postedOn || null,
        });
      }
    } catch (err) {
      errors.push({ company: company.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'workday' };
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
