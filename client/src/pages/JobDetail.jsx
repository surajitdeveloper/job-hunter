import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Wifi,
  Clock,
  ExternalLink,
  Bookmark,
  Send,
  Mail,
  DollarSign,
  Briefcase,
  Tag,
  RefreshCw,
} from 'lucide-react';
import { getJob, createApplication, sendEmail } from '../services/api';

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailForm, setEmailForm] = useState({
    recruiter_email: '',
    recruiter_name: '',
  });
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetchJob();
  }, [id]);

  const fetchJob = async () => {
    setLoading(true);
    try {
      const data = await getJob(id);
      setJob(data);
    } catch (err) {
      toast.error('Failed to load job');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      await createApplication({ job_id: id, status: 'saved' });
      toast.success('Job saved!');
      fetchJob();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleApply = async () => {
    try {
      await createApplication({ job_id: id, status: 'applied', method: 'direct' });
      toast.success('Marked as applied!');
      fetchJob();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    if (!emailForm.recruiter_email) {
      toast.error('Recruiter email is required');
      return;
    }
    setSending(true);
    try {
      await sendEmail({
        job_id: id,
        recruiter_email: emailForm.recruiter_email,
        recruiter_name: emailForm.recruiter_name,
      });
      toast.success('Application email sent!');
      setShowEmailForm(false);
      fetchJob();
    } catch (err) {
      toast.error(`Failed to send email: ${err.message}`);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="card p-12 text-center">
        <p className="text-gray-500">Job not found</p>
        <Link to="/jobs" className="btn-primary mt-4 inline-block">
          Back to Jobs
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 flex items-center gap-1"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Job Header */}
      <div className="card p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex-1">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{job.title}</h1>
            <div className="flex items-center gap-4 mt-2 flex-wrap">
              <span className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-1">
                <Building2 className="w-4 h-4" />
                {job.company}
              </span>
              <span className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                {job.location || 'Unknown'}
              </span>
              {job.remote === 1 && (
                <span className="badge-green">
                  <Wifi className="w-3 h-3 mr-1" />
                  Remote
                </span>
              )}
              <span className="badge-blue capitalize">{job.ats_source}</span>
              {job.job_type && (
                <span className="badge-purple capitalize">
                  <Briefcase className="w-3 h-3 mr-1" />
                  {job.job_type}
                </span>
              )}
              {job.salary && (
                <span className="badge-green">
                  <DollarSign className="w-3 h-3 mr-1" />
                  {job.salary}
                </span>
              )}
            </div>
            {job.department && (
              <p className="text-sm text-gray-500 mt-2 flex items-center gap-1">
                <Tag className="w-3 h-3" />
                {job.department}
              </p>
            )}
            {job.posted_at && (
              <p className="text-xs text-gray-400 mt-2 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Posted: {new Date(job.posted_at).toLocaleDateString()}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2">
            <button onClick={handleSave} className="btn-secondary text-sm flex items-center gap-2">
              <Bookmark className="w-4 h-4" />
              Save Job
            </button>
            <button onClick={handleApply} className="btn-primary text-sm flex items-center gap-2">
              <Send className="w-4 h-4" />
              Mark Applied
            </button>
            <button
              onClick={() => setShowEmailForm(!showEmailForm)}
              className="btn-success text-sm flex items-center gap-2"
            >
              <Mail className="w-4 h-4" />
              Email Recruiter
            </button>
            {job.url && (
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-sm flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                View Original
              </a>
            )}
          </div>
        </div>

        {/* Email Form */}
        {showEmailForm && (
          <form onSubmit={handleSendEmail} className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Mail className="w-4 h-4" />
              Send Application Email
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">Recruiter Email *</label>
                <input
                  type="email"
                  required
                  placeholder="recruiter@company.com"
                  className="input-field"
                  value={emailForm.recruiter_email}
                  onChange={(e) => setEmailForm(f => ({ ...f, recruiter_email: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">Recruiter Name</label>
                <input
                  type="text"
                  placeholder="John Smith"
                  className="input-field"
                  value={emailForm.recruiter_name}
                  onChange={(e) => setEmailForm(f => ({ ...f, recruiter_name: e.target.value }))}
                />
              </div>
            </div>
            <p className="text-xs text-gray-400">
              Your CV will be attached automatically. Configure email templates in Email & CV settings.
            </p>
            <div className="flex gap-2">
              <button type="submit" disabled={sending} className="btn-primary text-sm">
                {sending ? 'Sending...' : 'Send Email'}
              </button>
              <button
                type="button"
                onClick={() => setShowEmailForm(false)}
                className="btn-secondary text-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Applications for this job */}
      {job.applications?.length > 0 && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold mb-3">Application History</h3>
          <div className="space-y-2">
            {job.applications.map((app) => (
              <div key={app.id} className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800 last:border-0">
                <div className="flex items-center gap-3">
                  <StatusBadge status={app.status} />
                  {app.method && <span className="text-xs text-gray-400">via {app.method}</span>}
                  {app.email_sent === 1 && (
                    <span className="badge-green text-[10px]">
                      <Mail className="w-3 h-3 mr-1" />
                      Email Sent
                    </span>
                  )}
                </div>
                <span className="text-xs text-gray-400">
                  {new Date(app.created_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Job Description */}
      <div className="card p-6">
        <h3 className="text-sm font-semibold mb-4">Job Description</h3>
        <div className="prose prose-sm dark:prose-invert max-w-none text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
          {job.description || 'No description available.'}
        </div>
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
