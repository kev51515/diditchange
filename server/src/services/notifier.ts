import nodemailer from 'nodemailer';
import { prisma } from '../lib/prisma';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendChangeNotification(
  userEmail: string,
  monitorName: string,
  monitorUrl: string,
  changeSummary: string,
  diffExcerpt: string,
  changeId: string
): Promise<void> {
  const appUrl = process.env.APP_URL || 'http://localhost:5173';
  const changeUrl = `${appUrl}/changes/${changeId}`;

  const diffLines = diffExcerpt.split('\n').slice(0, 20).join('\n');
  const truncated = diffExcerpt.split('\n').length > 20 ? '\n... (truncated)' : '';

  // Escape all user-controlled data before embedding in HTML
  const safeMonitorName = escapeHtml(monitorName);
  const safeMonitorUrl = escapeHtml(monitorUrl);
  const safeChangeSummary = escapeHtml(changeSummary);
  const safeChangeUrl = escapeHtml(changeUrl);

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1a1a1a;">
  <h2>Change Detected</h2>
  <p><strong>${safeMonitorName}</strong> changed.</p>
  <p style="color: #6b7280;">
    <a href="${safeMonitorUrl}" style="color: #2563eb;">${safeMonitorUrl}</a>
  </p>
  <p style="background: #f3f4f6; padding: 8px 12px; border-radius: 6px; font-size: 14px;">
    ${safeChangeSummary}
  </p>
  <pre style="background: #1e1e1e; color: #d4d4d4; padding: 16px; border-radius: 8px; font-size: 13px; overflow-x: auto; white-space: pre-wrap;">${escapeHtml(diffLines)}${truncated}</pre>
  <a href="${safeChangeUrl}" style="display: inline-block; margin-top: 16px; background: #2563eb; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none;">
    View Full Diff
  </a>
  <hr style="margin-top: 32px; border: none; border-top: 1px solid #e5e7eb;" />
  <p style="font-size: 12px; color: #9ca3af;">
    You're receiving this because you set up a monitor on DidItChange.
  </p>
</body>
</html>`;

  await getTransporter().sendMail({
    from: process.env.EMAIL_FROM || 'noreply@diditchange.app',
    to: userEmail,
    subject: `[DidItChange] ${monitorName} has changed`,
    html,
  });
}

export async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  const appUrl = process.env.APP_URL || 'http://localhost:5173';
  const resetUrl = `${appUrl}/reset-password?token=${token}`;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1a1a1a;">
  <h2>Reset your password</h2>
  <p>Click the link below to reset your DidItChange password. This link expires in 1 hour.</p>
  <a href="${resetUrl}" style="display: inline-block; background: #2563eb; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none;">
    Reset Password
  </a>
  <p style="margin-top: 16px; font-size: 13px; color: #6b7280;">
    If you didn't request this, you can safely ignore this email.
  </p>
</body>
</html>`;

  await getTransporter().sendMail({
    from: process.env.EMAIL_FROM || 'noreply@diditchange.app',
    to: email,
    subject: 'Reset your DidItChange password',
    html,
  });
}

export async function dispatchNotifications(
  userId: string,
  changeId: string,
  monitorName: string,
  monitorUrl: string,
  changeSummary: string,
  diffText: string,
  notifyEmail: boolean
): Promise<void> {
  // In-app notification record
  await prisma.notification.create({
    data: { userId, changeId, channel: 'in_app' },
  });

  if (!notifyEmail) return;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.notifyEmail) return;

  try {
    await sendChangeNotification(
      user.email,
      monitorName,
      monitorUrl,
      changeSummary,
      diffText,
      changeId
    );
    await prisma.notification.create({
      data: { userId, changeId, channel: 'email' },
    });
  } catch (err) {
    console.error('Failed to send email notification:', err);
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
