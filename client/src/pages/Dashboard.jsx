import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  ClipboardList,
  Send,
  Mail,
  TrendingUp,
  Building2,
  MapPin,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { getStats } from '../services/api';

const STAT_CARDS = [
  { key: 'totalJobs', label: 'Total Jobs', icon: Briefcase, color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30' },
  { key: 'totalApplications', label: 'Applications', icon: ClipboardList, color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30' },
  { key: 'applied', label: 'Applied', icon: Send, color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/30' },
  { key: 'interviews', label: 'Interviews', icon: TrendingUp, color: 'text-amber-600 bg-amber-100 dark:bg-amber-900/30' },
  { key: 'emailsSent', label: 'Emails Sent', icon: Mail, color: 'text-rose-600 bg-rose-100 dark:bg-rose-900/30' },
];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const data = await getStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStats(); }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {STAT_CARDS.map((card) => (
          <div key={card.key} className="card p-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${card.color}`}>
                <card.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.[card.key] || 0}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{card.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Jobs by ATS Source */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Building2 className="w-4 h-4" />
            Jobs by ATS Source
          </h3>
          {stats?.bySource?.length > 0 ? (
            <div className="space-y-3">
              {stats.bySource.map((source) => (
                <div key={source.ats_source} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="badge-blue capitalize">{source.ats_source}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-32 h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand-500 rounded-full"
                        style={{ width: `${Math.min(100, (source.count / (stats.totalJobs || 1)) * 100)}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300 w-8 text-right">
                      {source.count}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">No jobs scraped yet. Run the scraper to get started!</p>
          )}
        </div>

        {/* Top Companies */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            Top Companies
          </h3>
          {stats?.byCompany?.length > 0 ? (
            <div className="space-y-2">
              {stats.byCompany.slice(0, 8).map((company, i) => (
                <div key={company.company} className="flex items-center justify-between py-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 w-5">{i + 1}.</span>
                    <span className="text-sm font-medium">{company.company}</span>
                  </div>
                  <span className="badge-gray">{company.count} jobs</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">No data yet.</p>
          )}
        </div>
      </div>

      {/* Recent Applications */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="w-4 h-4" />
            Recent Applications
          </h3>
          <Link to="/applications" className="text-xs text-brand-600 hover:text-brand-700 font-medium">
            View All
          </Link>
        </div>
        {stats?.recentApplications?.length > 0 ? (
          <div className="space-y-3">
            {stats.recentApplications.map((app) => (
              <div key={app.id} className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800 last:border-0">
                <div>
                  <p className="text-sm font-medium">{app.title}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <Building2 className="w-3 h-3" />
                    {app.company}
                    <span className="mx-1">-</span>
                    <MapPin className="w-3 h-3" />
                    <span className="badge-blue text-[10px] capitalize">{app.ats_source}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={app.status} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400">No applications yet. Browse jobs and start applying!</p>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link to="/scraper" className="card p-5 hover:border-brand-300 dark:hover:border-brand-700 transition-colors group">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/30 rounded-lg flex items-center justify-center">
              <RefreshCw className="w-5 h-5 text-brand-600" />
            </div>
            <div>
              <p className="text-sm font-semibold group-hover:text-brand-600 transition-colors">Run Scraper</p>
              <p className="text-xs text-gray-500">Fetch new jobs from ATS sites</p>
            </div>
            <ExternalLink className="w-4 h-4 ml-auto text-gray-400" />
          </div>
        </Link>
        <Link to="/jobs" className="card p-5 hover:border-brand-300 dark:hover:border-brand-700 transition-colors group">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center justify-center">
              <Briefcase className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm font-semibold group-hover:text-brand-600 transition-colors">Browse Jobs</p>
              <p className="text-xs text-gray-500">Filter and apply to positions</p>
            </div>
            <ExternalLink className="w-4 h-4 ml-auto text-gray-400" />
          </div>
        </Link>
        <Link to="/email" className="card p-5 hover:border-brand-300 dark:hover:border-brand-700 transition-colors group">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
              <Mail className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm font-semibold group-hover:text-brand-600 transition-colors">Email Setup</p>
              <p className="text-xs text-gray-500">Configure CV & email templates</p>
            </div>
            <ExternalLink className="w-4 h-4 ml-auto text-gray-400" />
          </div>
        </Link>
      </div>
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
