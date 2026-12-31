import { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import {
  Mail,
  Upload,
  FileText,
  CheckCircle2,
  XCircle,
  Edit3,
  Plus,
  Save,
  RefreshCw,
  Paperclip,
  Eye,
} from 'lucide-react';
import { verifyEmail, getTemplates, createTemplate, updateTemplate, getCvInfo, uploadCv } from '../services/api';

export default function EmailPage() {
  const [emailStatus, setEmailStatus] = useState(null);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [cvInfo, setCvInfo] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [showNewTemplate, setShowNewTemplate] = useState(false);
  const [newTemplate, setNewTemplate] = useState({ name: '', subject: '', body: '', is_default: false });
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [templatesData, cvData] = await Promise.all([
        getTemplates(),
        getCvInfo(),
      ]);
      setTemplates(templatesData);
      setCvInfo(cvData);
    } catch (err) {
      console.error(err);
    }
  };

  const handleVerifyEmail = async () => {
    setCheckingEmail(true);
    try {
      const result = await verifyEmail();
      setEmailStatus(result);
      if (result.connected) {
        toast.success('SMTP connection verified!');
      } else {
        toast.error(`SMTP connection failed: ${result.error}`);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCheckingEmail(false);
    }
  };

  const handleUploadCv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const result = await uploadCv(file);
      setCvInfo({ hasCv: true, filename: result.filename, path: `/uploads/${result.filename}` });
      toast.success('CV uploaded successfully!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveTemplate = async (template) => {
    try {
      if (template.id) {
        await updateTemplate(template.id, template);
        toast.success('Template updated!');
      } else {
        await createTemplate(template);
        toast.success('Template created!');
      }
      setEditingTemplate(null);
      setShowNewTemplate(false);
      setNewTemplate({ name: '', subject: '', body: '', is_default: false });
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const fillPreview = (text) => {
    return text
      .replace(/\{\{recruiterName\}\}/g, 'John Smith')
      .replace(/\{\{jobTitle\}\}/g, 'Senior Frontend Engineer')
      .replace(/\{\{company\}\}/g, 'Acme Corp')
      .replace(/\{\{applicantName\}\}/g, 'Your Name')
      .replace(/\{\{applicantEmail\}\}/g, 'your@email.com');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* SMTP Status */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
              <Mail className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Email Configuration</h2>
              <p className="text-xs text-gray-500">Configure SMTP settings in .env file on the server</p>
            </div>
          </div>
          <button
            onClick={handleVerifyEmail}
            disabled={checkingEmail}
            className="btn-secondary text-sm flex items-center gap-2"
          >
            {checkingEmail ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Mail className="w-4 h-4" />
            )}
            Verify Connection
          </button>
        </div>

        {emailStatus && (
          <div className={`p-3 rounded-lg flex items-center gap-2 ${
            emailStatus.connected
              ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400'
              : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400'
          }`}>
            {emailStatus.connected ? (
              <><CheckCircle2 className="w-4 h-4" /> SMTP connection verified successfully</>
            ) : (
              <><XCircle className="w-4 h-4" /> Connection failed: {emailStatus.error}</>
            )}
          </div>
        )}

        <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <p className="text-xs text-gray-500 mb-2 font-semibold">SMTP Settings (edit server/.env):</p>
          <code className="text-xs text-gray-600 dark:text-gray-400 block space-y-0.5">
            <div>SMTP_HOST=smtp.gmail.com</div>
            <div>SMTP_PORT=587</div>
            <div>SMTP_USER=your-email@gmail.com</div>
            <div>SMTP_PASS=your-app-password</div>
            <div>SMTP_FROM_NAME=Your Name</div>
            <div>SMTP_FROM_EMAIL=your-email@gmail.com</div>
          </code>
        </div>
      </div>

      {/* CV Upload */}
      <div className="card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold">CV / Resume</h2>
            <p className="text-xs text-gray-500">Upload your CV to auto-attach to application emails</p>
          </div>
        </div>

        {cvInfo?.hasCv ? (
          <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
            <div className="flex items-center gap-2">
              <Paperclip className="w-4 h-4 text-green-600" />
              <span className="text-sm font-medium text-green-700 dark:text-green-400">{cvInfo.filename}</span>
              <span className="badge-green text-[10px]">Uploaded</span>
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary text-xs"
            >
              Replace
            </button>
          </div>
        ) : (
          <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-8 text-center">
            <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-500 mb-3">
              Upload your CV (PDF, DOC, DOCX - max 10MB)
            </p>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="btn-primary text-sm"
            >
              {uploading ? 'Uploading...' : 'Choose File'}
            </button>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx"
          className="hidden"
          onChange={handleUploadCv}
        />
      </div>

      {/* Email Templates */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center">
              <Edit3 className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Email Templates</h2>
              <p className="text-xs text-gray-500">
                Use placeholders: {'{{recruiterName}}'}, {'{{jobTitle}}'}, {'{{company}}'}, {'{{applicantName}}'}, {'{{applicantEmail}}'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowNewTemplate(!showNewTemplate)}
            className="btn-primary text-sm flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            New Template
          </button>
        </div>

        {/* New Template Form */}
        {showNewTemplate && (
          <TemplateForm
            template={newTemplate}
            onChange={setNewTemplate}
            onSave={() => handleSaveTemplate(newTemplate)}
            onCancel={() => { setShowNewTemplate(false); setNewTemplate({ name: '', subject: '', body: '', is_default: false }); }}
          />
        )}

        {/* Template List */}
        <div className="space-y-3">
          {templates.map(tpl => (
            <div key={tpl.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
              {editingTemplate === tpl.id ? (
                <TemplateForm
                  template={tpl}
                  onChange={(updated) => {
                    setTemplates(prev => prev.map(t => t.id === tpl.id ? { ...t, ...updated } : t));
                  }}
                  onSave={() => handleSaveTemplate(tpl)}
                  onCancel={() => setEditingTemplate(null)}
                />
              ) : (
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{tpl.name}</span>
                      {tpl.is_default === 1 && <span className="badge-blue text-[10px]">Default</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setPreviewTemplate(previewTemplate === tpl.id ? null : tpl.id)}
                        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                        title="Preview"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setEditingTemplate(tpl.id)}
                        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                        title="Edit"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Subject: {tpl.subject}</p>

                  {previewTemplate === tpl.id && (
                    <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                      <p className="text-xs font-semibold text-gray-500 mb-1">Preview:</p>
                      <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-2">
                        Subject: {fillPreview(tpl.subject)}
                      </p>
                      <div className="text-xs text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                        {fillPreview(tpl.body)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TemplateForm({ template, onChange, onSave, onCancel }) {
  const [local, setLocal] = useState(template);

  const handleChange = (field, value) => {
    const updated = { ...local, [field]: value };
    setLocal(updated);
    onChange(updated);
  };

  return (
    <div className="space-y-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
      <div>
        <label className="text-xs font-medium text-gray-500 mb-1 block">Template Name</label>
        <input
          type="text"
          className="input-field"
          value={local.name}
          onChange={(e) => handleChange('name', e.target.value)}
          placeholder="e.g., Cold Outreach"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-gray-500 mb-1 block">Subject</label>
        <input
          type="text"
          className="input-field"
          value={local.subject}
          onChange={(e) => handleChange('subject', e.target.value)}
          placeholder="Application for {{jobTitle}} - {{applicantName}}"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-gray-500 mb-1 block">Body</label>
        <textarea
          className="input-field min-h-[200px]"
          value={local.body}
          onChange={(e) => handleChange('body', e.target.value)}
          placeholder="Dear {{recruiterName}},&#10;&#10;..."
        />
      </div>
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            className="rounded border-gray-300 text-brand-600"
            checked={local.is_default}
            onChange={(e) => handleChange('is_default', e.target.checked)}
          />
          Set as default
        </label>
        <div className="flex gap-2">
          <button onClick={onCancel} className="btn-secondary text-sm">Cancel</button>
          <button onClick={onSave} className="btn-primary text-sm flex items-center gap-1">
            <Save className="w-4 h-4" /> Save
          </button>
        </div>
      </div>
    </div>
  );
}
