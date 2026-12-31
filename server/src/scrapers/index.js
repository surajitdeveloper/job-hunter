/**
 * ATS Scraper Orchestrator
 * Coordinates scraping across all supported ATS platforms
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/database.js';
import { scrapeGreenhouse } from './greenhouse.js';
import { scrapeLever } from './lever.js';
import { scrapeAshby } from './ashby.js';
import { scrapeWorkable } from './workable.js';
import { scrapeGem } from './gem.js';
import { scrapeDover } from './dover.js';

const SCRAPERS = {
  greenhouse: scrapeGreenhouse,
  lever: scrapeLever,
  ashby: scrapeAshby,
  workable: scrapeWorkable,
  gem: scrapeGem,
  dover: scrapeDover,
};

/**
 * Run all scrapers or specific ones
 */
export async function runScrapers(options = {}) {
  const {
    sources = Object.keys(SCRAPERS),
    searchTerms = ['frontend engineer', 'full stack engineer', 'react', 'software engineer'],
    locationFilters = ['remote'],
  } = options;

  const results = {
    totalFound: 0,
    totalNew: 0,
    totalUpdated: 0,
    bySource: {},
    errors: [],
    startedAt: new Date().toISOString(),
  };

  const scraperPromises = sources
    .filter(s => SCRAPERS[s])
    .map(async (source) => {
      try {
        console.log(`🔍 Scraping ${source}...`);
        const scraperFn = SCRAPERS[source];
        const { jobs, errors } = await scraperFn(searchTerms, locationFilters);

        results.bySource[source] = {
          found: jobs.length,
          new: 0,
          updated: 0,
          errors: errors.length,
        };

        if (errors.length > 0) {
          results.errors.push(...errors.map(e => ({ source, ...e })));
        }

        // Save jobs to database
        const { newCount, updatedCount } = saveJobs(jobs);
        results.bySource[source].new = newCount;
        results.bySource[source].updated = updatedCount;
        results.totalFound += jobs.length;
        results.totalNew += newCount;
        results.totalUpdated += updatedCount;

        console.log(`✅ ${source}: ${jobs.length} found, ${newCount} new, ${updatedCount} updated`);
      } catch (err) {
        console.error(`❌ ${source}: ${err.message}`);
        results.errors.push({ source, error: err.message });
        results.bySource[source] = { found: 0, new: 0, updated: 0, errors: 1 };
      }
    });

  await Promise.allSettled(scraperPromises);

  results.completedAt = new Date().toISOString();
  console.log(`\n📊 Scraping complete: ${results.totalFound} found, ${results.totalNew} new, ${results.totalUpdated} updated`);

  return results;
}

/**
 * Save scraped jobs to the database
 */
function saveJobs(jobs) {
  const db = getDb();
  let newCount = 0;
  let updatedCount = 0;

  const insertStmt = db.prepare(`
    INSERT INTO jobs (id, title, company, location, description, url, salary, job_type, remote, ats_source, ats_job_id, company_slug, department, posted_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(ats_source, ats_job_id) DO UPDATE SET
      title = excluded.title,
      company = excluded.company,
      location = excluded.location,
      description = excluded.description,
      url = excluded.url,
      salary = excluded.salary,
      job_type = excluded.job_type,
      remote = excluded.remote,
      department = excluded.department,
      posted_at = excluded.posted_at,
      scraped_at = datetime('now'),
      is_active = 1
  `);

  const checkStmt = db.prepare('SELECT id FROM jobs WHERE ats_source = ? AND ats_job_id = ?');

  const transaction = db.transaction((jobList) => {
    for (const job of jobList) {
      const existing = checkStmt.get(job.ats_source, job.ats_job_id);
      const id = existing ? existing.id : uuidv4();

      insertStmt.run(
        id,
        job.title,
        job.company,
        job.location,
        job.description,
        job.url,
        job.salary,
        job.job_type,
        job.remote,
        job.ats_source,
        job.ats_job_id,
        job.company_slug,
        job.department,
        job.posted_at
      );

      if (existing) {
        updatedCount++;
      } else {
        newCount++;
      }
    }
  });

  transaction(jobs);
  return { newCount, updatedCount };
}

export function getSupportedSources() {
  return Object.keys(SCRAPERS);
}
