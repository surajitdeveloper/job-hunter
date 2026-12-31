/**
 * Polymer ATS Scraper
 * Site: jobs.polymer.co
 * Note: Polymer is a newer ATS platform for tech companies.
 * Uses public career page API endpoints.
 */

const KNOWN_COMPANIES = [
  'retool', 'linear', 'mercury', 'ramp', 'notion',
  'vercel', 'supabase', 'resend', 'cal', 'dub',
  'inngest', 'trigger', 'clerk', 'stytch', 'workos',
  'neon', 'planetscale', 'railway', 'render', 'fly',
  'cloudflare', 'fastly', 'netlify', 'aws-amplify',
  'convex', 'fauna', 'hasura', 'prisma', 'drizzle',
];

export async function scrapePolymer(searchTerms = [], locationFilters = []) {
  const jobs = [];
  const errors = [];

  for (const company of KNOWN_COMPANIES) {
    try {
      const url = `https://jobs.polymer.co/api/v1/${company}/jobs`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CareerOps/1.0',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const postings = Array.isArray(data) ? data : (data.jobs || data.openings || []);
      if (postings.length === 0) continue;

      for (const posting of postings) {
        const title = posting.title || posting.name || '';
        const locationName = posting.location || posting.locationName || '';
        const descText = (posting.description || '').toLowerCase();

        const titleLower = title.toLowerCase();
        const matchesTerm = searchTerms.length === 0 || searchTerms.some(term =>
          titleLower.includes(term.toLowerCase())
        );
        if (!matchesTerm) continue;

        const isRemote = posting.remote ||
          /remote|anywhere|distributed/i.test(locationName) ||
          /remote/i.test(title) ||
          /remote/i.test(descText);

        const matchesLocation = locationFilters.length === 0 || locationFilters.some(loc =>
          locationName.toLowerCase().includes(loc.toLowerCase())
        ) || isRemote;
        if (!matchesLocation) continue;

        let salary = null;
        if (posting.salary) {
          salary = posting.salary;
        } else {
          const salaryMatch = descText.match(/\$[\d,]+(?:\s*-\s*\$[\d,]+)?/);
          if (salaryMatch) salary = salaryMatch[0];
        }

        jobs.push({
          title,
          company: posting.companyName || formatCompanyName(company),
          location: locationName || (isRemote ? 'Remote' : 'Unknown'),
          description: stripHtml(posting.description || '').slice(0, 5000),
          url: posting.url || posting.applyUrl || `https://jobs.polymer.co/${company}/${posting.id || posting.slug}`,
          salary,
          job_type: posting.employmentType || 'full-time',
          remote: isRemote ? 1 : 0,
          ats_source: 'polymer',
          ats_job_id: `pl-${company}-${posting.id || posting.slug}`,
          company_slug: company,
          department: posting.department || posting.team || null,
          posted_at: posting.publishedAt || posting.createdAt || null,
        });
      }
    } catch (err) {
      errors.push({ company, error: err.message });
    }
  }

  return { jobs, errors, source: 'polymer' };
}

function formatCompanyName(slug) {
  return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
