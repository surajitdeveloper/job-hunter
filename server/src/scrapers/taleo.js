/**
 * Taleo ATS Scraper (Oracle)
 * API: https://{company}.taleo.net/careersection/jobdetail.ftl
 * Site: taleo.net
 * Note: Taleo is Oracle's legacy ATS. Some companies expose job feeds via REST endpoints.
 */

const KNOWN_COMPANIES = [
  { slug: 'oracle', subdomain: 'oracle', careersection: 'ExternalSearch', displayName: 'Oracle' },
  { slug: 'fedex', subdomain: 'fedex', careersection: 'FXSearchCS', displayName: 'FedEx' },
  { slug: 'cocacola', subdomain: 'coca-cola', careersection: 'CCNAGLOBAL', displayName: 'Coca-Cola' },
  { slug: 'toyota', subdomain: 'toyota', careersection: 'ExternalSearch', displayName: 'Toyota' },
  { slug: 'ford', subdomain: 'ford', careersection: 'Ford_Careers', displayName: 'Ford' },
  { slug: 'gm', subdomain: 'gm', careersection: 'ExternalSearch', displayName: 'General Motors' },
  { slug: 'intel', subdomain: 'intel', careersection: 'IntelExternalSearch', displayName: 'Intel' },
  { slug: 'cisco', subdomain: 'cisco', careersection: 'ExternalSearch', displayName: 'Cisco' },
  { slug: 'ibm', subdomain: 'ibm', careersection: 'IBMExternalSearch', displayName: 'IBM' },
  { slug: 'accenture', subdomain: 'accenture', careersection: 'ExternalSearch', displayName: 'Accenture' },
  { slug: 'deloitte', subdomain: 'deloitte', careersection: 'ExternalSearch', displayName: 'Deloitte' },
  { slug: 'ey', subdomain: 'ey', careersection: 'ExternalSearch', displayName: 'EY' },
  { slug: 'kpmg', subdomain: 'kpmg', careersection: 'ExternalSearch', displayName: 'KPMG' },
  { slug: 'pwc', subdomain: 'pwc', careersection: 'ExternalSearch', displayName: 'PwC' },
  { slug: 'lockheedmartin', subdomain: 'lockheedmartin', careersection: 'ExternalSearch', displayName: 'Lockheed Martin' },
];

export async function scrapeTaleo(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      // Taleo has an internal REST API for search
      const searchQuery = searchTerms.length > 0 ? searchTerms[0] : 'engineer';
      const url = `https://${company.subdomain}.taleo.net/careersection/rest/jobboard/searchjobs?lang=en&portal=1010${encodeURIComponent(company.careersection)}`;

      // Try the JSON API endpoint first
      const apiUrl = `https://${company.subdomain}.taleo.net/careersection/${company.careersection}/moresearch.ftl?lang=en&keyword=${encodeURIComponent(searchQuery)}&radiusUnit=KM&location=&_pageSize=25&sortBy=0`;

      const response = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) continue;

      const html = await response.text();

      // Parse job listings from HTML
      const jobRegex = /<a[^>]*href="[^"]*jobdetail\.ftl\?job=(\d+)[^"]*"[^>]*>([^<]+)<\/a>/gi;
      const locationRegex = /<span[^>]*class="[^"]*colLocation[^"]*"[^>]*>([^<]*)<\/span>/gi;

      let match;
      const rawJobs = [];
      const locations = [];

      while ((match = jobRegex.exec(html)) !== null) {
        rawJobs.push({ id: match[1], title: match[2].trim() });
      }

      while ((match = locationRegex.exec(html)) !== null) {
        locations.push(match[1].trim());
      }

      for (let i = 0; i < rawJobs.length; i++) {
        const rawJob = rawJobs[i];
        const title = rawJob.title;
        const locationName = locations[i] || '';

        // Filter by search terms
        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        // Check remote
        const isRemote = /remote|anywhere|distributed|virtual|work from home/i.test(locationName) ||
          /remote/i.test(title);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        jobs.push({
          title,
          company: company.displayName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: title,
          url: `https://${company.subdomain}.taleo.net/careersection/${company.careersection}/jobdetail.ftl?job=${rawJob.id}&lang=en`,
          salary: null,
          job_type: 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'taleo',
          ats_job_id: `tl-${company.slug}-${rawJob.id}`,
          company_slug: company.slug,
          department: null,
          posted_at: null,
        });
      }
    } catch (err) {
      errors.push({ company: company.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'taleo' };
}
