/**
 * ADP Workforce Now ATS Scraper
 * Site: workforcenow.adp.com
 * Note: ADP is primarily an enterprise HR/payroll platform. Career pages
 * are typically behind authenticated portals. This scraper attempts to
 * access public-facing ADP career page feeds where available.
 */

const KNOWN_COMPANIES = [
  { slug: 'adp', portalId: 'adp', displayName: 'ADP' },
  { slug: 'paychex', portalId: 'paychex', displayName: 'Paychex' },
  { slug: 'ceridian', portalId: 'ceridian', displayName: 'Ceridian' },
  { slug: 'paylocity', portalId: 'paylocity', displayName: 'Paylocity' },
  { slug: 'paycom', portalId: 'paycom', displayName: 'Paycom' },
  { slug: 'ukg', portalId: 'ukg', displayName: 'UKG' },
  { slug: 'trinet', portalId: 'trinet', displayName: 'TriNet' },
  { slug: 'insperity', portalId: 'insperity', displayName: 'Insperity' },
];

export async function scrapeAdp(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      // ADP Workforce Now typically uses this endpoint format
      const url = `https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=${company.portalId}&ccId=19000101_000001&lang=en_US&selectedMenuKey=CurrentOpenings`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
        },
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) continue;

      const html = await response.text();

      // Try to extract job data from the HTML
      // ADP uses dynamic rendering, so we look for embedded JSON data
      const jsonMatch = html.match(/var\s+jobList\s*=\s*(\[[\s\S]*?\]);/);
      if (!jsonMatch) {
        // Try alternate pattern — data embedded in script tags
        const dataMatch = html.match(/"requisitions"\s*:\s*(\[[\s\S]*?\])/);
        if (!dataMatch) continue;
      }

      let jobData = [];
      try {
        const rawData = jsonMatch ? jsonMatch[1] : '[]';
        jobData = JSON.parse(rawData);
      } catch {
        continue;
      }

      for (const posting of jobData) {
        const title = posting.title || posting.jobTitle || '';
        const locationName = posting.location || posting.jobLocation || '';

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
          description: posting.description || title,
          url: posting.url || url,
          salary: null,
          job_type: 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'adp',
          ats_job_id: `adp-${company.slug}-${posting.id || posting.requisitionId || Math.random().toString(36).slice(2)}`,
          company_slug: company.slug,
          department: posting.department || null,
          posted_at: posting.postDate || null,
        });
      }
    } catch (err) {
      errors.push({ company: company.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'adp' };
}
