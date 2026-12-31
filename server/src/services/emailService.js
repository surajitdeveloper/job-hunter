import nodemailer from 'nodemailer';
import { getDb } from '../db/database.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

/**
 * Fill template placeholders like {{jobTitle}}, {{company}}, etc.
 */
function fillTemplate(template, data) {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return data[key] || match;
  });
}

/**
 * Send application email with CV to a recruiter
 */
export async function sendApplicationEmail({
  recruiterEmail,
  recruiterName,
  jobTitle,
  company,
  templateId,
  cvPath,
  customSubject,
  customBody,
  applicantName,
  applicantEmail,
}) {
  const db = getDb();
  const transport = getTransporter();

  // Get template
  let subject, body;
  if (customSubject && customBody) {
    subject = customSubject;
    body = customBody;
  } else {
    const tplId = templateId || 'tpl-default';
    const template = db.prepare('SELECT * FROM email_templates WHERE id = ?').get(tplId);
    if (!template) throw new Error('Email template not found');
    subject = template.subject;
    body = template.body;
  }

  // Template data
  const templateData = {
    recruiterName: recruiterName || 'Hiring Manager',
    jobTitle: jobTitle || 'Open Position',
    company: company || 'your company',
    applicantName: applicantName || process.env.SMTP_FROM_NAME || 'Applicant',
    applicantEmail: applicantEmail || process.env.SMTP_FROM_EMAIL || '',
  };

  subject = fillTemplate(subject, templateData);
  body = fillTemplate(body, templateData);

  // Build email options
  const mailOptions = {
    from: `"${process.env.SMTP_FROM_NAME || 'Job Applicant'}" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER}>`,
    to: recruiterEmail,
    subject,
    text: body,
    html: body.replace(/\n/g, '<br>'),
  };

  // Attach CV if path provided
  if (cvPath) {
    const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
    const fullPath = path.join(uploadsDir, cvPath);
    if (fs.existsSync(fullPath)) {
      mailOptions.attachments = [
        {
          filename: path.basename(fullPath),
          path: fullPath,
        },
      ];
    }
  }

  // Send email
  const info = await transport.sendMail(mailOptions);

  return {
    messageId: info.messageId,
    accepted: info.accepted,
    rejected: info.rejected,
    subject,
  };
}

/**
 * Verify SMTP connection
 */
export async function verifyEmailConnection() {
  const transport = getTransporter();
  try {
    await transport.verify();
    return { connected: true };
  } catch (error) {
    return { connected: false, error: error.message };
  }
}
