/**
 * JobDiva ATS Scraper
 * Site: jobdiva.com
 * Note: JobDiva is an enterprise recruiting platform, primarily used by
 * staffing agencies. It provides a public job search portal.
 */

const PORTAL_CONFIG = {
  baseUrl: 'https://www.jobdiva.com/portal',
  searchEndpoint: '/searchjobs',
};

const KNOWN_PORTALS = [
  { slug: 'default', portalId: '', displayName: 'JobDiva' },
  { slug: 'accenture', portalId: 'accenture', displayName: 'Accenture (via JobDiva)' },
  { slug: 'infosys', portalId: 'infosys', displayName: 'Infosys (via JobDiva)' },
  { slug: 'wipro', portalId: 'wipro', displayName: 'Wipro (via JobDiva)' },
  { slug: 'cognizant', portalId: 'cognizant', displayName: 'Cognizant (via JobDiva)' },
  { slug: 'tcs', portalId: 'tcs', displayName: 'TCS (via JobDiva)' },
  { slug: 'hcl', portalId: 'hcl', displayName: 'HCL (via JobDiva)' },
  { slug: 'mindtree', portalId: 'mindtree', displayName: 'Mindtree (via JobDiva)' },
  { slug: 'ltimindtree', portalId: 'ltimindtree', displayName: 'LTIMindtree (via JobDiva)' },
];

export async function scrapeJobdiva(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  try {
    // JobDiva's public portal search
    const searchQuery = searchTerms.length > 0 ? searchTerms.join(' OR ') : 'engineer';
    const locationQuery = locationFilters.length > 0 ? locationFilters[0] : '';

    const url = `https://www.jobdiva.com/api/publicportal/jobsearch?keywords=${encodeURIComponent(searchQuery)}&location=${encodeURIComponent(locationQuery)}&pageSize=50&pageNumber=1`;

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      // Try the HTML portal
      const htmlUrl = `https://www.jobdiva.com/portal/?a=lo7ep2ftxqz6gp7ctwxi21x36di35y96j3y9djnfgwq%3D&SearchString=${encodeURIComponent(searchQuery)}&SearchLocation=${encodeURIComponent(locationQuery)}`;

      const htmlResp = await fetch(htmlUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
          'Accept': 'text/html',
        },
        signal: AbortSignal.timeout(20000),
      });

      if (htmlResp.ok) {
        const html = await htmlResp.text();
        // Parse HTML job listings
        const jobRegex = /<div[^>]*class="[^"]*job-title[^"]*"[^>]*>[\s\S]*?<a[^>]*href="([^"]*)"[^>]*>([^<]+)<\/a>/gi;
        let match;
        while ((match = jobRegex.exec(html)) !== null) {
          const jobUrl = match[1];
          const title = match[2].trim();

          const titleLower = title.toLowerCase();
          const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
            titleLower.includes(term.toLowerCase())
          );
          if (!matchesTerm) continue;

          const isRemote = /remote/i.test(title);

          jobs.push({
            title,
            company: 'JobDiva',
            location: isRemote ? 'Remote' : locationQuery || 'Unknown',
            description: title,
            url: jobUrl.startsWith('http') ? jobUrl : `https://www.jobdiva.com${jobUrl}`,
            salary: null,
            job_type: 'contract',
            remote: isRemote ? 1 : 0,
            ats_source: 'jobdiva',
            ats_job_id: `jd-${jobUrl.split('/').pop() || Math.random().toString(36).slice(2)}`,
            company_slug: 'jobdiva',
            department: null,
            posted_at: null,
          });
        }
      }
      return { jobs, errors, source: 'jobdiva' };
    }

    const data = await response.json();
    const postings = data.jobs || data.results || data.data || [];

    for (const posting of postings) {
      const title = posting.title || posting.jobTitle || '';
      const locationName = posting.location || posting.city || '';
      const descText = (posting.description || posting.jobDescription || '').toLowerCase();

      const titleLower = title.toLowerCase();
      const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
        titleLower.includes(term.toLowerCase())
      );
      if (!matchesTerm) continue;

      const isRemote = /remote|anywhere|distributed|virtual/i.test(locationName) ||
        /remote/i.test(title) || /remote/i.test(descText);

      const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
        locationName.toLowerCase().includes(loc.toLowerCase())
      ) || isRemote;
      if (!matchesLocation) continue;

      let salary = null;
      if (posting.payRate) salary = `$${posting.payRate}/hr`;
      if (posting.salary) salary = posting.salary;

      jobs.push({
        title,
        company: posting.company || posting.clientName || 'JobDiva',
        location: locationName || (isRemote ? 'Remote' : 'Unknown'),
        description: stripHtml(posting.description || posting.jobDescription || title).slice(0, 5000),
        url: posting.url || posting.applyUrl || `https://www.jobdiva.com/portal/?jobId=${posting.id}`,
        salary,
        job_type: posting.jobType || 'contract',
        remote: isRemote ? 1 : 0,
        ats_source: 'jobdiva',
        ats_job_id: `jd-${posting.id || posting.jobId || Math.random().toString(36).slice(2)}`,
        company_slug: 'jobdiva',
        department: posting.category || null,
        posted_at: posting.datePosted || posting.publishDate || null,
      });
    }
  } catch (err) {
    errors.push({ source: 'jobdiva', error: err.message });
  }

  return { jobs, errors, source: 'jobdiva' };
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
