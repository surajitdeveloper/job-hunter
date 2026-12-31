/**
 * SAP SuccessFactors ATS Scraper
 * Site: successfactors.com, careers.{company}.com (powered by SuccessFactors)
 * Note: SuccessFactors is SAP's cloud HCM suite. Career sites often use
 * their public API endpoint for job searches.
 */

const KNOWN_COMPANIES = [
  { slug: 'sap', apiBase: 'https://jobs.sap.com/api/jobs', displayName: 'SAP' },
  { slug: 'siemens', apiBase: 'https://jobs.siemens.com/api/jobs', displayName: 'Siemens' },
  { slug: 'basf', apiBase: 'https://basf.jobs/api/jobs', displayName: 'BASF' },
  { slug: 'bosch', apiBase: 'https://jobs.smartrecruiters.com/api/jobs', displayName: 'Bosch' },
  { slug: 'allianz', apiBase: 'https://careers.allianz.com/api/jobs', displayName: 'Allianz' },
  { slug: 'merck', apiBase: 'https://jobs.merck.com/api/jobs', displayName: 'Merck' },
  { slug: 'bayer', apiBase: 'https://career.bayer.com/api/jobs', displayName: 'Bayer' },
  { slug: 'henkel', apiBase: 'https://henkel.jobs/api/jobs', displayName: 'Henkel' },
  { slug: 'continental', apiBase: 'https://jobs.continental.com/api/jobs', displayName: 'Continental' },
  { slug: 'dhl', apiBase: 'https://careers.dhl.com/api/jobs', displayName: 'DHL' },
  { slug: 'schneider', apiBase: 'https://careers.se.com/api/jobs', displayName: 'Schneider Electric' },
  { slug: 'philips', apiBase: 'https://jobs.philips.com/api/jobs', displayName: 'Philips' },
  { slug: 'unilever', apiBase: 'https://careers.unilever.com/api/jobs', displayName: 'Unilever' },
  { slug: 'nestle', apiBase: 'https://careers.nestle.com/api/jobs', displayName: 'Nestlé' },
  { slug: 'loreal', apiBase: 'https://careers.loreal.com/api/jobs', displayName: "L'Oréal" },
];

export async function scrapeSuccessFactors(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      const searchQuery = searchTerms.length > 0 ? searchTerms[0] : 'engineer';
      const url = `${company.apiBase}?keyword=${encodeURIComponent(searchQuery)}&limit=25&offset=0&sortBy=relevance`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) continue;

      let data;
      try {
        data = await response.json();
      } catch {
        continue;
      }

      const postings = data.jobs || data.requisitionList || data.positions || data.results || [];
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.title || posting.name || posting.jobReqLocTitle || '';
        const locationName = posting.location || posting.locationDescription || posting.primaryLocation || '';
        const descText = (posting.description || posting.externalDescription || '').toLowerCase();

        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        const isRemote = /remote|anywhere|distributed|virtual|work from home/i.test(locationName) ||
          /remote/i.test(title) || /remote/i.test(descText);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        let salary = null;
        const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?/);
        if (salaryMatch) salary = salaryMatch[0];

        const jobUrl = posting.url || posting.applyUrl || posting.canonicalPositionUrl ||
          `${company.apiBase.replace('/api/jobs', '')}/job/${posting.id || posting.jobReqId}`;

        jobs.push({
          title,
          company: company.displayName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.description || posting.externalDescription || title).slice(0, 5000),
          url: jobUrl,
          salary,
          job_type: posting.employeeClass || posting.jobType || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'successfactors',
          ats_job_id: `sf-${company.slug}-${posting.id || posting.jobReqId || Math.random().toString(36).slice(2)}`,
          company_slug: company.slug,
          department: posting.department || posting.division || posting.category || null,
          posted_at: posting.postingDate || posting.startDate || null,
        });
      }
    } catch (err) {
      errors.push({ company: company.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'successfactors' };
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
