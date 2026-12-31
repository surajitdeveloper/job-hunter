import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ClipboardList,
  Building2,
  MapPin,
  Wifi,
  ExternalLink,
  Trash2,
  ChevronDown,
  Mail,
  RefreshCw,
  Filter,
} from 'lucide-react';
import { getApplications, updateApplication, deleteApplication } from '../services/api';

const STATUSES = ['saved', 'applied', 'interview', 'offered', 'rejected', 'withdrawn'];

export default function Applications() {
  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [editingId, setEditingId] = useState(null);

  const fetchApplications = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (statusFilter) params.status = statusFilter;
      const data = await getApplications(params);
      setApplications(data.applications);
      setPagination(data.pagination);
    } catch (err) {
      toast.error('Failed to load applications');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => { fetchApplications(); }, [fetchApplications]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      await updateApplication(id, { status: newStatus });
      toast.success(`Status updated to ${newStatus}`);
      fetchApplications(pagination.page);
      setEditingId(null);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to remove this application?')) return;
    try {
      await deleteApplication(id);
      toast.success('Application removed');
      fetchApplications(pagination.page);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row items-start md:items-center gap-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-400" />
          <span className="text-sm text-gray-500">Filter by status:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setStatusFilter('')}
            className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${
              !statusFilter ? 'bg-brand-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            All ({pagination.total})
          </button>
          {STATUSES.map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`text-xs px-3 py-1.5 rounded-full font-medium capitalize transition-colors ${
                statusFilter === s ? 'bg-brand-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Application List */}
      {loading ? (
        <div className="flex items-center justify-center h-32">
          <RefreshCw className="w-6 h-6 text-brand-500 animate-spin" />
        </div>
      ) : applications.length === 0 ? (
        <div className="card p-12 text-center">
          <ClipboardList className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400">No applications yet</h3>
          <p className="text-sm text-gray-400 mt-1">
            Save or apply to jobs from the{' '}
            <Link to="/jobs" className="text-brand-600 hover:text-brand-700">Job Board</Link>
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {applications.map((app) => (
            <div key={app.id} className="card p-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/jobs/${app.job_id}`}
                    className="text-sm font-semibold text-gray-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400"
                  >
                    {app.title}
                  </Link>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="text-xs text-gray-500 flex items-center gap-1">
                      <Building2 className="w-3 h-3" />
                      {app.company}
                    </span>
                    <span className="text-xs text-gray-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {app.location || 'Unknown'}
                    </span>
                    {app.remote === 1 && (
                      <span className="badge-green text-[10px]">
                        <Wifi className="w-3 h-3 mr-1" /> Remote
                      </span>
                    )}
                    <span className="badge-blue text-[10px] capitalize">{app.ats_source}</span>
                    {app.email_sent === 1 && (
                      <span className="badge-purple text-[10px]">
                        <Mail className="w-3 h-3 mr-1" /> Email Sent
                      </span>
                    )}
                    {app.salary && (
                      <span className="text-xs text-emerald-600">{app.salary}</span>
                    )}
                  </div>
                  {app.notes && (
                    <p className="text-xs text-gray-400 mt-1">{app.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Status dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => setEditingId(editingId === app.id ? null : app.id)}
                      className="flex items-center gap-1"
                    >
                      <StatusBadge status={app.status} />
                      <ChevronDown className="w-3 h-3 text-gray-400" />
                    </button>
                    {editingId === app.id && (
                      <div className="absolute right-0 top-full mt-1 z-10 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1 min-w-[140px]">
                        {STATUSES.map(s => (
                          <button
                            key={s}
                            onClick={() => handleStatusChange(app.id, s)}
                            className={`w-full text-left px-3 py-1.5 text-xs capitalize hover:bg-gray-100 dark:hover:bg-gray-800 ${
                              s === app.status ? 'font-semibold text-brand-600' : 'text-gray-700 dark:text-gray-300'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {app.url && (
                    <a
                      href={app.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                      title="View original posting"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  <button
                    onClick={() => handleDelete(app.id)}
                    className="text-gray-400 hover:text-red-500"
                    title="Remove application"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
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
  return <span className={styles[status] || 'badge-gray'}>{status}</span>;
}
