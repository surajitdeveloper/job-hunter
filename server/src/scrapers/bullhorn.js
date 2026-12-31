/**
 * Bullhorn ATS Scraper
 * Site: bullhorn.com
 * Note: Bullhorn is a staffing/recruiting-focused ATS. Some agencies
 * expose public career portals via Bullhorn's Career Portal API.
 */

const KNOWN_PORTALS = [
  { slug: 'roberthalf', portalUrl: 'https://www.roberthalf.com/api/jobs', displayName: 'Robert Half' },
  { slug: 'randstad', portalUrl: 'https://www.randstad.com/api/jobs', displayName: 'Randstad' },
  { slug: 'adecco', portalUrl: 'https://www.adeccousa.com/api/jobs', displayName: 'Adecco' },
  { slug: 'manpower', portalUrl: 'https://www.manpower.com/api/jobs', displayName: 'Manpower' },
  { slug: 'kellyservices', portalUrl: 'https://www.kellyservices.com/api/jobs', displayName: 'Kelly Services' },
  { slug: 'hays', portalUrl: 'https://www.hays.com/api/jobs', displayName: 'Hays' },
  { slug: 'michaelpage', portalUrl: 'https://www.michaelpage.com/api/jobs', displayName: 'Michael Page' },
  { slug: 'kforce', portalUrl: 'https://www.kforce.com/api/jobs', displayName: 'Kforce' },
  { slug: 'insighglobal', portalUrl: 'https://www.insightglobal.com/api/jobs', displayName: 'Insight Global' },
  { slug: 'teksystems', portalUrl: 'https://www.teksystems.com/api/jobs', displayName: 'TEKsystems' },
];

export async function scrapeBullhorn(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const portal of KNOWN_PORTALS) {
    try {
      // Bullhorn Career Portal uses REST-like endpoints
      const searchQuery = searchTerms.length > 0 ? searchTerms[0] : 'engineer';
      const url = `${portal.portalUrl}?keyword=${encodeURIComponent(searchQuery)}&count=25&start=0&sort=-dateLastPublished`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      let data;
      try {
        data = await response.json();
      } catch {
        continue;
      }

      const postings = data.data || data.jobs || data.results || [];
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.title || posting.name || '';
        const locationName = posting.publishedCategory?.name
          ? `${posting.address?.city || ''}, ${posting.address?.state || ''}`
          : posting.location || '';

        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        const isRemote = posting.onSite === 'Remote' ||
          /remote|anywhere|distributed|virtual/i.test(locationName) ||
          /remote/i.test(title);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        let salary = null;
        if (posting.salary) salary = posting.salary;
        if (posting.payRate) salary = `$${posting.payRate}/hr`;

        jobs.push({
          title,
          company: portal.displayName,
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.publicDescription || posting.description || title).slice(0, 5000),
          url: posting.url || posting.applyUrl || portal.portalUrl.replace('/api/jobs', `/job/${posting.id}`),
          salary,
          job_type: posting.employmentType || posting.type || 'contract',
          remote: isRemote ? 1 : 0,
          ats_source: 'bullhorn',
          ats_job_id: `bull-${portal.slug}-${posting.id}`,
          company_slug: portal.slug,
          department: posting.publishedCategory?.name || posting.category || null,
          posted_at: posting.dateLastPublished || posting.dateAdded || null,
        });
      }
    } catch (err) {
      errors.push({ portal: portal.slug, error: err.message });
    }
  }

  return { jobs, errors, source: 'bullhorn' };
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
