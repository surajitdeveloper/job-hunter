import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  Search,
  Play,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Database,
  Zap,
  Plus,
  X,
} from 'lucide-react';
import { runScraper, getScraperStatus, getScraperSources } from '../services/api';

const SOURCE_INFO = {
  greenhouse: { label: 'Greenhouse', color: 'bg-green-500', description: 'Discord, Stripe, Airbnb, Coinbase, Figma...' },
  lever: { label: 'Lever', color: 'bg-blue-500', description: 'Netflix, Twitch, Palantir, Coursera...' },
  ashby: { label: 'Ashby', color: 'bg-purple-500', description: 'Ramp, Notion, Linear, Vercel, Retool...' },
  workable: { label: 'Workable', color: 'bg-orange-500', description: 'Mural, Toggl, Buffer, Hotjar, Zapier...' },
  gem: { label: 'Gem', color: 'bg-cyan-500', description: 'Coinbase, Instacart, DoorDash, Lyft...' },
  dover: { label: 'Dover', color: 'bg-pink-500', description: 'Ramp, Notion, Retool, Supabase...' },
};

const DEFAULT_TERMS = ['frontend engineer', 'full stack engineer', 'react', 'software engineer'];
const DEFAULT_LOCATIONS = ['remote'];

export default function ScraperPage() {
  const [sources, setSources] = useState([]);
  const [selectedSources, setSelectedSources] = useState([]);
  const [searchTerms, setSearchTerms] = useState(DEFAULT_TERMS);
  const [locationFilters, setLocationFilters] = useState(DEFAULT_LOCATIONS);
  const [newTerm, setNewTerm] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [lastStatus, setLastStatus] = useState(null);

  useEffect(() => {
    getScraperSources().then(data => {
      setSources(data.sources);
      setSelectedSources(data.sources);
    }).catch(() => {});

    getScraperStatus().then(data => {
      setLastStatus(data);
      if (data.lastResult) setResult(data.lastResult);
    }).catch(() => {});
  }, []);

  const toggleSource = (source) => {
    setSelectedSources(prev =>
      prev.includes(source)
        ? prev.filter(s => s !== source)
        : [...prev, source]
    );
  };

  const addTerm = () => {
    if (newTerm.trim() && !searchTerms.includes(newTerm.trim())) {
      setSearchTerms(prev => [...prev, newTerm.trim()]);
      setNewTerm('');
    }
  };

  const removeTerm = (term) => {
    setSearchTerms(prev => prev.filter(t => t !== term));
  };

  const addLocation = () => {
    if (newLocation.trim() && !locationFilters.includes(newLocation.trim())) {
      setLocationFilters(prev => [...prev, newLocation.trim()]);
      setNewLocation('');
    }
  };

  const removeLocation = (loc) => {
    setLocationFilters(prev => prev.filter(l => l !== loc));
  };

  const handleRun = async () => {
    if (selectedSources.length === 0) {
      toast.error('Select at least one ATS source');
      return;
    }
    setRunning(true);
    setResult(null);
    toast.loading('Scraping jobs from ATS sites...', { id: 'scraping' });

    try {
      const data = await runScraper({
        sources: selectedSources,
        searchTerms,
        locationFilters,
      });
      setResult(data);
      toast.success(`Found ${data.totalFound} jobs (${data.totalNew} new)`, { id: 'scraping' });
    } catch (err) {
      toast.error(`Scraping failed: ${err.message}`, { id: 'scraping' });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/30 rounded-lg flex items-center justify-center">
            <Zap className="w-5 h-5 text-brand-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Job Scraper</h2>
            <p className="text-xs text-gray-500">
              Fetch jobs from ATS platforms: Greenhouse, Lever, Ashby, Workable, Gem, Dover
            </p>
          </div>
        </div>

        {/* ATS Sources */}
        <div className="mb-5">
          <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">
            ATS Sources
          </label>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {sources.map(source => {
              const info = SOURCE_INFO[source] || { label: source, color: 'bg-gray-500', description: '' };
              const selected = selectedSources.includes(source);
              return (
                <button
                  key={source}
                  onClick={() => toggleSource(source)}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    selected
                      ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20'
                      : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${info.color}`} />
                    <span className="text-sm font-medium">{info.label}</span>
                    {selected && <CheckCircle2 className="w-4 h-4 text-brand-500 ml-auto" />}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1 truncate">{info.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Terms */}
        <div className="mb-5">
          <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">
            Search Terms (Job Titles)
          </label>
          <div className="flex flex-wrap gap-2 mb-2">
            {searchTerms.map(term => (
              <span key={term} className="badge-blue flex items-center gap-1">
                {term}
                <button onClick={() => removeTerm(term)} className="hover:text-blue-900">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Add search term..."
              className="input-field flex-1"
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addTerm()}
            />
            <button onClick={addTerm} className="btn-secondary text-sm flex items-center gap-1">
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>
        </div>

        {/* Location Filters */}
        <div className="mb-5">
          <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">
            Location Filters
          </label>
          <div className="flex flex-wrap gap-2 mb-2">
            {locationFilters.map(loc => (
              <span key={loc} className="badge-green flex items-center gap-1">
                {loc}
                <button onClick={() => removeLocation(loc)} className="hover:text-green-900">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Add location..."
              className="input-field flex-1"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addLocation()}
            />
            <button onClick={addLocation} className="btn-secondary text-sm flex items-center gap-1">
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>
        </div>

        {/* Run Button */}
        <button
          onClick={handleRun}
          disabled={running}
          className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-base"
        >
          {running ? (
            <>
              <RefreshCw className="w-5 h-5 animate-spin" />
              Scraping jobs...
            </>
          ) : (
            <>
              <Play className="w-5 h-5" />
              Run Scraper
            </>
          )}
        </button>
      </div>

      {/* Results */}
      {result && (
        <div className="card p-6">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Database className="w-4 h-4" />
            Scrape Results
          </h3>

          <div className="grid grid-cols-3 gap-4 mb-4">
            <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <p className="text-2xl font-bold text-blue-600">{result.totalFound}</p>
              <p className="text-xs text-gray-500">Total Found</p>
            </div>
            <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <p className="text-2xl font-bold text-green-600">{result.totalNew}</p>
              <p className="text-xs text-gray-500">New Jobs</p>
            </div>
            <div className="text-center p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
              <p className="text-2xl font-bold text-amber-600">{result.totalUpdated}</p>
              <p className="text-xs text-gray-500">Updated</p>
            </div>
          </div>

          {/* Per-source breakdown */}
          {result.bySource && Object.entries(result.bySource).length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-gray-500 uppercase">By Source</h4>
              {Object.entries(result.bySource).map(([source, stats]) => {
                const info = SOURCE_INFO[source] || { label: source, color: 'bg-gray-500' };
                return (
                  <div key={source} className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${info.color}`} />
                      <span className="text-sm font-medium capitalize">{info.label}</span>
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="text-gray-500">{stats.found} found</span>
                      <span className="text-green-600">{stats.new} new</span>
                      <span className="text-amber-600">{stats.updated} updated</span>
                      {stats.errors > 0 && (
                        <span className="text-red-500 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> {stats.errors} errors
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {result.errors?.length > 0 && (
            <div className="mt-4">
              <h4 className="text-xs font-semibold text-red-500 uppercase mb-2">Errors</h4>
              <div className="text-xs text-gray-500 space-y-1 max-h-32 overflow-y-auto">
                {result.errors.slice(0, 10).map((err, i) => (
                  <p key={i} className="flex items-center gap-1">
                    <XCircle className="w-3 h-3 text-red-400 shrink-0" />
                    <span className="capitalize">{err.source || err.board || err.company}</span>: {err.error}
                  </p>
                ))}
                {result.errors.length > 10 && (
                  <p className="text-gray-400">...and {result.errors.length - 10} more</p>
                )}
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center gap-2 text-xs text-gray-400">
            <Clock className="w-3 h-3" />
            {result.startedAt && `Started: ${new Date(result.startedAt).toLocaleString()}`}
            {result.completedAt && ` | Completed: ${new Date(result.completedAt).toLocaleString()}`}
          </div>
        </div>
      )}
    </div>
  );
}
