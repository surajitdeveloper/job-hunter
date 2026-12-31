import { Router } from 'express';
import { runScrapers, getSupportedSources } from '../scrapers/index.js';

const router = Router();

let scrapeStatus = { running: false, lastResult: null };

// POST /api/scraper/run - Run scrapers
router.post('/run', async (req, res) => {
  if (scrapeStatus.running) {
    return res.status(409).json({ error: 'Scraper is already running' });
  }

  const {
    sources,
    searchTerms = ['frontend engineer', 'full stack engineer', 'react', 'software engineer'],
    locationFilters = ['remote'],
  } = req.body;

  scrapeStatus.running = true;

  try {
    // Respond immediately with status
    res.json({ message: 'Scraping started', status: 'running' });

    // Run scrapers in background
    const result = await runScrapers({ sources, searchTerms, locationFilters });
    scrapeStatus.lastResult = result;
    scrapeStatus.running = false;
  } catch (error) {
    scrapeStatus.running = false;
    scrapeStatus.lastResult = { error: error.message };
  }
});

// POST /api/scraper/run-sync - Run scrapers synchronously (wait for result)
router.post('/run-sync', async (req, res) => {
  if (scrapeStatus.running) {
    return res.status(409).json({ error: 'Scraper is already running' });
  }

  const {
    sources,
    searchTerms = ['frontend engineer', 'full stack engineer', 'react', 'software engineer'],
    locationFilters = ['remote'],
  } = req.body;

  scrapeStatus.running = true;

  try {
    const result = await runScrapers({ sources, searchTerms, locationFilters });
    scrapeStatus.lastResult = result;
    scrapeStatus.running = false;
    res.json(result);
  } catch (error) {
    scrapeStatus.running = false;
    res.status(500).json({ error: error.message });
  }
});

// GET /api/scraper/status - Get scraper status
router.get('/status', (req, res) => {
  res.json(scrapeStatus);
});

// GET /api/scraper/sources - List supported ATS sources
router.get('/sources', (req, res) => {
  res.json({ sources: getSupportedSources() });
});

export default router;
