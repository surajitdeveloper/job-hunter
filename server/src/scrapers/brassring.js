/**
 * BrassRing ATS Scraper (IBM/Kenexa)
 * Site: brassring.com
 * Note: BrassRing is IBM's enterprise ATS (now part of IBM Watson Talent).
 * It uses dynamic rendering and session-based access. This scraper
 * attempts to access public career feeds where available.
 */

const KNOWN_COMPANIES = [
  { slug: 'jpmorgan', gwId: 'JPC', displayName: 'JPMorgan Chase' },
  { slug: 'goldmansachs', gwId: 'GS', displayName: 'Goldman Sachs' },
  { slug: 'morganstanley', gwId: 'MS', displayName: 'Morgan Stanley' },
  { slug: 'bankofamerica', gwId: 'BOA', displayName: 'Bank of America' },
  { slug: 'wellsfargo', gwId: 'WF', displayName: 'Wells Fargo' },
  { slug: 'citigroup', gwId: 'CITI', displayName: 'Citigroup' },
  { slug: 'barclays', gwId: 'BAR', displayName: 'Barclays' },
  { slug: 'hsbc', gwId: 'HSBC', displayName: 'HSBC' },
  { slug: 'ubs', gwId: 'UBS', displayName: 'UBS' },
  { slug: 'deutschebank', gwId: 'DB', displayName: 'Deutsche Bank' },
  { slug: 'ge', gwId: 'GE', displayName: 'General Electric' },
  { slug: 'honeywell', gwId: 'HON', displayName: 'Honeywell' },
  { slug: '3m', gwId: '3M', displayName: '3M' },
];

export async function scrapeBrassring(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      // BrassRing uses TalentBrew powered career sites with JSON feeds
      // Try common TalentBrew API patterns
      const searchQuery = searchTerms.length > 0 ? searchTerms[0] : 'engineer';
      const url = `https://jobs.${company.slug}.com/api/apply/v2/jobs?brand=${company.gwId}&keyword=${encodeURIComponent(searchQuery)}&limit=25&offset=0`;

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

      const postings = data.jobs || data.requisitionList || data.results || [];
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.title || posting.jobTitle || '';
        const locationName = posting.location || posting.primaryLocation || '';

        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        const isRemote = /remote|anywhere|distributed|virtual/i.test(locationName) ||
          /remote/i.test(title);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        jobs.push({
          title,
          company: company.displayName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.description || posting.jobDescription || title).slice(0, 5000),
          url: posting.applyUrl || posting.jobUrl || posting.url || `https://jobs.${company.slug}.com`,
          salary: null,
          job_type: posting.jobType || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'brassring',
          ats_job_id: `br-${company.slug}-${posting.requisitionId || posting.id || Math.random().toString(36).slice(2)}`,
          company_slug: company.slug,
          department: posting.category || posting.department || null,
          posted_at: posting.postedDate || posting.datePosted || null,
        });
      }
    } catch (err) {
      errors.push({ company: company.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'brassring' };
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
