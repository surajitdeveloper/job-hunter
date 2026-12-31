/**
 * iCIMS ATS Scraper
 * API: https://careers-{company}.icims.com/jobs/search?pr=0&schemaId=&o=
 * Site: icims.com
 * Note: iCIMS provides JSON feeds via their career portal API
 */

const KNOWN_COMPANIES = [
  { slug: 'uber', portal: 'uber', displayName: 'Uber' },
  { slug: 'amazon', portal: 'amazon', displayName: 'Amazon' },
  { slug: 'boeing', portal: 'boeing', displayName: 'Boeing' },
  { slug: 'unitedhealth', portal: 'external-unitedhealth', displayName: 'UnitedHealth Group' },
  { slug: 'northropgrumman', portal: 'northropgrumman', displayName: 'Northrop Grumman' },
  { slug: 'raytheon', portal: 'rtx', displayName: 'Raytheon' },
  { slug: 'generaldynamics', portal: 'generaldynamics', displayName: 'General Dynamics' },
  { slug: 'progressive', portal: 'progressive', displayName: 'Progressive' },
  { slug: 'humana', portal: 'humana', displayName: 'Humana' },
  { slug: 'cummins', portal: 'cummins', displayName: 'Cummins' },
  { slug: 'pepsico', portal: 'pepsico', displayName: 'PepsiCo' },
  { slug: 'nike', portal: 'nike', displayName: 'Nike' },
  { slug: 'verizon', portal: 'verizon', displayName: 'Verizon' },
  { slug: 'comcast', portal: 'comcast', displayName: 'Comcast' },
  { slug: 'att', portal: 'att', displayName: 'AT&T' },
  { slug: 'tmobile', portal: 'tmobile', displayName: 'T-Mobile' },
  { slug: 'lowes', portal: 'lowes', displayName: "Lowe's" },
  { slug: 'homedepot', portal: 'homedepot', displayName: 'Home Depot' },
];

export async function scrapeIcims(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      // iCIMS has a JSON search endpoint
      const searchQuery = searchTerms.length > 0 ? searchTerms[0] : 'engineer';
      const url = `https://careers-${company.portal}.icims.com/jobs/search?pr=25&searchKeyword=${encodeURIComponent(searchQuery)}&mobile=false&width=1200&height=800&bga=true&needsRedirect=false&jan1offset=-300&jun1offset=-240&in_iframe=1&_=${Date.now()}`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) continue;

      const html = await response.text();

      // Parse job listings from the HTML response
      const jobRegex = /<a[^>]*class="[^"]*iCIMS_Anchor[^"]*"[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/gi;
      const locationRegex = /<span[^>]*class="[^"]*iCIMS_JobLocation[^"]*"[^>]*>([^<]*)<\/span>/gi;

      let match;
      const rawJobs = [];

      while ((match = jobRegex.exec(html)) !== null) {
        const jobUrl = match[1];
        const jobTitle = match[2].trim();
        if (jobTitle && jobUrl && jobUrl.includes('/jobs/')) {
          rawJobs.push({ url: jobUrl, title: jobTitle });
        }
      }

      const locations = [];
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
        const isRemote = /remote|anywhere|distributed|work from home|virtual/i.test(locationName) ||
          /remote/i.test(title);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        // Extract job ID from URL
        const jobIdMatch = rawJob.url.match(/\/jobs\/(\d+)/);
        const jobId = jobIdMatch ? jobIdMatch[1] : `${i}`;

        const fullUrl = rawJob.url.startsWith('http')
          ? rawJob.url
          : `https://careers-${company.portal}.icims.com${rawJob.url}`;

        jobs.push({
          title,
          company: company.displayName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: title,
          url: fullUrl,
          salary: null,
          job_type: 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'icims',
          ats_job_id: `ic-${company.slug}-${jobId}`,
          company_slug: company.slug,
          department: null,
          posted_at: null,
        });
      }
    } catch (err) {
      errors.push({ company: company.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'icims' };
}
