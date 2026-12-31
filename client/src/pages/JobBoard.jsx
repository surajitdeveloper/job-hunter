import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Search,
  Filter,
  MapPin,
  Building2,
  Clock,
  Wifi,
  ExternalLink,
  Bookmark,
  Send,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  X,
  DollarSign,
} from 'lucide-react';
import { getJobs, createApplication } from '../services/api';

const ATS_SOURCES = ['greenhouse', 'lever', 'ashby', 'workable', 'gem', 'dover'];

export default function JobBoard() {
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    source: '',
    remote: false,
    location: '',
    company: '',
    job_type: '',
  });
  const [showFilters, setShowFilters] = useState(false);

  const fetchJobs = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (filters.search) params.search = filters.search;
      if (filters.source) params.source = filters.source;
      if (filters.remote) params.remote = 'true';
      if (filters.location) params.location = filters.location;
      if (filters.company) params.company = filters.company;
      if (filters.job_type) params.job_type = filters.job_type;

      const data = await getJobs(params);
      setJobs(data.jobs);
      setPagination(data.pagination);
    } catch (err) {
      toast.error('Failed to load jobs');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchJobs(); }, [fetchJobs]);

  const handleSave = async (jobId) => {
    try {
      await createApplication({ job_id: jobId, status: 'saved' });
      toast.success('Job saved!');
      fetchJobs(pagination.page);
    } catch (err) {
      if (err.message.includes('already exists')) {
        toast('Already saved', { icon: 'ℹ️' });
      } else {
        toast.error(err.message);
      }
    }
  };

  const handleApply = async (jobId) => {
    try {
      await createApplication({ job_id: jobId, status: 'applied', method: 'direct' });
      toast.success('Marked as applied!');
      fetchJobs(pagination.page);
    } catch (err) {
      if (err.message.includes('already exists')) {
        toast('Already tracked', { icon: 'ℹ️' });
      } else {
        toast.error(err.message);
      }
    }
  };

  const clearFilters = () => {
    setFilters({ search: '', source: '', remote: false, location: '', company: '', job_type: '' });
  };

  const activeFilterCount = Object.values(filters).filter(v => v && v !== false).length;

  return (
    <div className="space-y-4">
      {/* Search & Filters Bar */}
      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search jobs by title, company, or keywords..."
              className="input-field pl-10"
              value={filters.search}
              onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && fetchJobs()}
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`btn-secondary flex items-center gap-2 ${activeFilterCount > 0 ? 'ring-2 ring-brand-500' : ''}`}
          >
            <Filter className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="bg-brand-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
          <button onClick={() => fetchJobs()} className="btn-primary">
            Search
          </button>
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block">ATS Source</label>
              <select
                className="input-field"
                value={filters.source}
                onChange={(e) => setFilters(f => ({ ...f, source: e.target.value }))}
              >
                <option value="">All Sources</option>
                {ATS_SOURCES.map(s => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block">Location</label>
              <input
                type="text"
                placeholder="e.g., San Francisco"
                className="input-field"
                value={filters.location}
                onChange={(e) => setFilters(f => ({ ...f, location: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block">Company</label>
              <input
                type="text"
                placeholder="e.g., Stripe"
                className="input-field"
                value={filters.company}
                onChange={(e) => setFilters(f => ({ ...f, company: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block">Job Type</label>
              <select
                className="input-field"
                value={filters.job_type}
                onChange={(e) => setFilters(f => ({ ...f, job_type: e.target.value }))}
              >
                <option value="">All Types</option>
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
              </select>
            </div>
            <div className="col-span-2 md:col-span-4 flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                  checked={filters.remote}
                  onChange={(e) => setFilters(f => ({ ...f, remote: e.target.checked }))}
                />
                <Wifi className="w-4 h-4 text-emerald-500" />
                Remote Only
              </label>
              {activeFilterCount > 0 && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Results info */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {pagination.total} jobs found
        </p>
        <p className="text-sm text-gray-500">
          Page {pagination.page} of {pagination.totalPages || 1}
        </p>
      </div>

      {/* Job List */}
      {loading ? (
        <div className="flex items-center justify-center h-32">
          <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : jobs.length === 0 ? (
        <div className="card p-12 text-center">
          <Briefcase className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400">No jobs found</h3>
          <p className="text-sm text-gray-400 mt-1">Try adjusting your search or run the scraper to fetch new jobs.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div key={job.id} className="card p-4 hover:border-brand-300 dark:hover:border-brand-700 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      to={`/jobs/${job.id}`}
                      className="text-sm font-semibold text-gray-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400 truncate"
                    >
                      {job.title}
                    </Link>
                    {job.application_status && (
                      <StatusBadge status={job.application_status} />
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="text-xs text-gray-500 flex items-center gap-1">
                      <Building2 className="w-3 h-3" />
                      {job.company}
                    </span>
                    <span className="text-xs text-gray-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {job.location || 'Unknown'}
                    </span>
                    {job.remote === 1 && (
                      <span className="badge-green text-[10px]">
                        <Wifi className="w-3 h-3 mr-1" />
                        Remote
                      </span>
                    )}
                    <span className="badge-blue text-[10px] capitalize">{job.ats_source}</span>
                    {job.salary && (
                      <span className="text-xs text-emerald-600 flex items-center gap-1">
                        <DollarSign className="w-3 h-3" />
                        {job.salary}
                      </span>
                    )}
                    {job.posted_at && (
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(job.posted_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleSave(job.id)}
                    className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1"
                    title="Save job"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    Save
                  </button>
                  <button
                    onClick={() => handleApply(job.id)}
                    className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1"
                    title="Mark as applied"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Apply
                  </button>
                  {job.url && (
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1"
                      title="View original posting"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <button
            onClick={() => fetchJobs(pagination.page - 1)}
            disabled={pagination.page <= 1}
            className="btn-secondary text-sm px-3 py-1.5 flex items-center gap-1 disabled:opacity-50"
          >
            <ChevronLeft className="w-4 h-4" />
            Prev
          </button>
          {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
            const page = Math.max(1, Math.min(pagination.page - 2, pagination.totalPages - 4)) + i;
            if (page > pagination.totalPages) return null;
            return (
              <button
                key={page}
                onClick={() => fetchJobs(page)}
                className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                  page === pagination.page
                    ? 'bg-brand-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                {page}
              </button>
            );
          })}
          <button
            onClick={() => fetchJobs(pagination.page + 1)}
            disabled={pagination.page >= pagination.totalPages}
            className="btn-secondary text-sm px-3 py-1.5 flex items-center gap-1 disabled:opacity-50"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    saved: 'badge-gray',
    applied: 'badge-blue',
    interview: 'badge-purple',
    offered: 'badge-green',
    rejected: 'badge-red',
    withdrawn: 'badge-yellow',
  };
  return <span className={`${styles[status] || 'badge-gray'} text-[10px]`}>{status}</span>;
}
