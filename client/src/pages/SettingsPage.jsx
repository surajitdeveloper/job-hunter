import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  Settings,
  User,
  Search,
  Plus,
  Trash2,
  Save,
  Tag,
  MapPin,
  Wifi,
  Database,
  RefreshCw,
} from 'lucide-react';
import { getSettings, updateSettings, getProfiles, createProfile, deleteProfile } from '../services/api';

export default function SettingsPage() {
  const [settings, setSettings] = useState({});
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNewProfile, setShowNewProfile] = useState(false);
  const [newProfile, setNewProfile] = useState({
    name: '',
    roles: '',
    locations: '',
    keywords: '',
    exclude_keywords: '',
    remote_only: true,
    ats_sources: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [settingsData, profilesData] = await Promise.all([
        getSettings(),
        getProfiles(),
      ]);
      setSettings(settingsData);
      setProfiles(profilesData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    try {
      await updateSettings(settings);
      toast.success('Settings saved!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateProfile = async () => {
    if (!newProfile.name.trim()) {
      toast.error('Profile name is required');
      return;
    }
    try {
      await createProfile({
        ...newProfile,
        roles: newProfile.roles.split(',').map(s => s.trim()).filter(Boolean),
        locations: newProfile.locations.split(',').map(s => s.trim()).filter(Boolean),
        keywords: newProfile.keywords.split(',').map(s => s.trim()).filter(Boolean),
        exclude_keywords: newProfile.exclude_keywords.split(',').map(s => s.trim()).filter(Boolean),
        ats_sources: newProfile.ats_sources.split(',').map(s => s.trim()).filter(Boolean),
      });
      toast.success('Search profile created!');
      setShowNewProfile(false);
      setNewProfile({
        name: '', roles: '', locations: '', keywords: '',
        exclude_keywords: '', remote_only: true, ats_sources: '',
      });
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteProfile = async (id) => {
    if (!confirm('Delete this search profile?')) return;
    try {
      await deleteProfile(id);
      toast.success('Profile deleted');
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Applicant Info */}
      <div className="card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
            <User className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Applicant Info</h2>
            <p className="text-xs text-gray-500">Your details used in email templates</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">Full Name</label>
            <input
              type="text"
              className="input-field"
              value={settings.applicant_name || ''}
              onChange={(e) => setSettings(s => ({ ...s, applicant_name: e.target.value }))}
              placeholder="Your Full Name"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">Email</label>
            <input
              type="email"
              className="input-field"
              value={settings.applicant_email || ''}
              onChange={(e) => setSettings(s => ({ ...s, applicant_email: e.target.value }))}
              placeholder="your@email.com"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">Phone</label>
            <input
              type="tel"
              className="input-field"
              value={settings.applicant_phone || ''}
              onChange={(e) => setSettings(s => ({ ...s, applicant_phone: e.target.value }))}
              placeholder="+1 (555) 123-4567"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">LinkedIn</label>
            <input
              type="url"
              className="input-field"
              value={settings.applicant_linkedin || ''}
              onChange={(e) => setSettings(s => ({ ...s, applicant_linkedin: e.target.value }))}
              placeholder="https://linkedin.com/in/yourprofile"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">Portfolio / Website</label>
            <input
              type="url"
              className="input-field"
              value={settings.applicant_website || ''}
              onChange={(e) => setSettings(s => ({ ...s, applicant_website: e.target.value }))}
              placeholder="https://yourportfolio.com"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">GitHub</label>
            <input
              type="url"
              className="input-field"
              value={settings.applicant_github || ''}
              onChange={(e) => setSettings(s => ({ ...s, applicant_github: e.target.value }))}
              placeholder="https://github.com/username"
            />
          </div>
        </div>

        <button onClick={handleSaveSettings} className="btn-primary mt-4 flex items-center gap-2">
          <Save className="w-4 h-4" /> Save Settings
        </button>
      </div>

      {/* Search Profiles */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
              <Search className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Search Profiles</h2>
              <p className="text-xs text-gray-500">Save search configurations for quick scraping</p>
            </div>
          </div>
          <button
            onClick={() => setShowNewProfile(!showNewProfile)}
            className="btn-primary text-sm flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> New Profile
          </button>
        </div>

        {showNewProfile && (
          <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg space-y-3">
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block">Profile Name *</label>
              <input
                type="text"
                className="input-field"
                value={newProfile.name}
                onChange={(e) => setNewProfile(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Frontend Remote US"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  <Tag className="w-3 h-3 inline mr-1" />
                  Roles (comma-separated)
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={newProfile.roles}
                  onChange={(e) => setNewProfile(p => ({ ...p, roles: e.target.value }))}
                  placeholder="frontend engineer, react developer"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  <MapPin className="w-3 h-3 inline mr-1" />
                  Locations (comma-separated)
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={newProfile.locations}
                  onChange={(e) => setNewProfile(p => ({ ...p, locations: e.target.value }))}
                  placeholder="remote, san francisco"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">Keywords</label>
                <input
                  type="text"
                  className="input-field"
                  value={newProfile.keywords}
                  onChange={(e) => setNewProfile(p => ({ ...p, keywords: e.target.value }))}
                  placeholder="react, typescript, next.js"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  <Database className="w-3 h-3 inline mr-1" />
                  ATS Sources (comma-separated)
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={newProfile.ats_sources}
                  onChange={(e) => setNewProfile(p => ({ ...p, ats_sources: e.target.value }))}
                  placeholder="greenhouse, lever, ashby"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                className="rounded border-gray-300 text-brand-600"
                checked={newProfile.remote_only}
                onChange={(e) => setNewProfile(p => ({ ...p, remote_only: e.target.checked }))}
              />
              <Wifi className="w-4 h-4 text-emerald-500" />
              Remote Only
            </label>
            <div className="flex gap-2">
              <button onClick={() => setShowNewProfile(false)} className="btn-secondary text-sm">Cancel</button>
              <button onClick={handleCreateProfile} className="btn-primary text-sm flex items-center gap-1">
                <Save className="w-4 h-4" /> Create Profile
              </button>
            </div>
          </div>
        )}

        {/* Profile List */}
        {profiles.length > 0 ? (
          <div className="space-y-3">
            {profiles.map(profile => (
              <div key={profile.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold">{profile.name}</span>
                    {profile.remote_only === 1 && (
                      <span className="badge-green text-[10px] ml-2">
                        <Wifi className="w-3 h-3 mr-1" /> Remote
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleDeleteProfile(profile.id)}
                    className="text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {profile.roles && profile.roles.split(',').map(r => (
                    <span key={r} className="badge-blue text-[10px]">{r.trim()}</span>
                  ))}
                  {profile.locations && profile.locations.split(',').map(l => (
                    <span key={l} className="badge-green text-[10px]">{l.trim()}</span>
                  ))}
                  {profile.ats_sources && profile.ats_sources.split(',').map(s => (
                    <span key={s} className="badge-purple text-[10px]">{s.trim()}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400 text-center py-4">
            No search profiles yet. Create one to save your search configuration.
          </p>
        )}
      </div>
    </div>
  );
}
