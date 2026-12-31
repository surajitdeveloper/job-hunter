/**
 * SmartRecruiters ATS Scraper
 * API: https://api.smartrecruiters.com/v1/companies/{id}/postings
 * Site: jobs.smartrecruiters.com
 * Note: SmartRecruiters has a public, well-documented API
 */

const KNOWN_COMPANIES = [
  'Visa', 'Bosch', 'IKEA', 'Skechers', 'McDonald', 'Equinox',
  'Adidas', 'TravisPerkins', 'GroupM', 'Bayer', 'Siemens',
  'AirAsia', 'Cognizant', 'Accenture', 'Infosys', 'Wipro',
  'TCS', 'HCL', 'DXC', 'CapGemini', 'CGI',
  'Publicis', 'WPP', 'Dentsu', 'Havas',
  'JLL', 'CBRE', 'Cushman', 'Colliers',
  'ABInBev', 'Heineken', 'Diageo', 'Nestle',
  'Unilever', 'ProcterGamble', 'Johnson', 'Pfizer',
];

export async function scrapeSmartRecruiters(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      const searchQuery = searchTerms.length > 0 ? searchTerms[0] : '';
      const url = `https://api.smartrecruiters.com/v1/companies/${company}/postings?limit=100${searchQuery ? '&q=' + encodeURIComponent(searchQuery) : ''}`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const postings = data.content || [];
      if (postings.length === 0) continue;

      const companyName = data.company?.name || formatCompanyName(company);

      for (const posting of postings) {
        const title = posting.name || '';
        const loc = posting.location || {};
        const locationName = [loc.city, loc.region, loc.country]
          .filter(Boolean).join(', ');
        const descText = (posting.jobAd?.sections?.jobDescription?.text || '').toLowerCase();

        // Filter by search terms
        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        // Check remote
        const isRemote = posting.location?.remote === true ||
          /remote|anywhere|distributed|work from home/i.test(locationName) ||
          /remote/i.test(title);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        // Extract salary
        let salary = null;
        if (posting.compensation?.min && posting.compensation?.max) {
          salary = `$${posting.compensation.min.toLocaleString()} - $${posting.compensation.max.toLocaleString()}`;
        }

        jobs.push({
          title,
          company: companyName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.jobAd?.sections?.jobDescription?.text || '').slice(0, 5000),
          url: posting.ref || `https://jobs.smartrecruiters.com/${company}/${posting.id}`,
          salary,
          job_type: posting.typeOfEmployment?.label || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'smartrecruiters',
          ats_job_id: `sr-${company.toLowerCase()}-${posting.id || posting.refNumber}`,
          company_slug: company.toLowerCase(),
          department: posting.department?.label || null,
          posted_at: posting.releasedDate || posting.createdOn || null,
        });
      }
    } catch (err) {
      errors.push({ company, error: err.message });
    }
  }

  return { jobs, errors, source: 'smartrecruiters' };
}

function formatCompanyName(slug) {
  return slug.replace(/([A-Z])/g, ' $1').trim();
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
