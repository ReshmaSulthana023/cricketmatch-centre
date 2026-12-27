import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

let cachedTransporter: Transporter | null = null;

export function isSmtpConfigured(): boolean {
  return Boolean(env.smtpUser && env.smtpPass && (env.smtpHost || env.smtpUser.includes('@gmail.com')));
}

function getTransporter(): Transporter | null {
  if (!isSmtpConfigured()) return null;
  if (!cachedTransporter) {
    const isGmail = !env.smtpHost && env.smtpUser.includes('@gmail.com');
    cachedTransporter = nodemailer.createTransport({
      host: isGmail ? 'smtp.gmail.com' : env.smtpHost,
      port: isGmail ? 587 : env.smtpPort,
      secure: isGmail ? false : env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return cachedTransporter;
}

export async function sendLoginOtpEmail(
  to: string,
  code: string
): Promise<{ sentViaSmtp: boolean; devOtp?: string }> {
  const transporter = getTransporter();

  if (!transporter) {
    if (env.nodeEnv === 'development' || env.nodeEnv === 'test') {
      console.log(`[EmailOTP:DEV] Sign-in code for ${to}: ${code} (expires in 10 minutes)`);
      return { sentViaSmtp: false, devOtp: code };
    }
    throw new Error('EMAIL_NOT_CONFIGURED');
  }

  await transporter.sendMail({
    from: env.smtpFrom,
    to,
    subject: `${code} is your Krikbuzz Live sign-in code`,
    text: `Your Krikbuzz Live one-time sign-in code is ${code}. It expires in 10 minutes. If you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;background:#060B14;color:#f1f5f9;padding:32px;border-radius:16px;max-width:480px;margin:0 auto;">
        <h2 style="margin:0 0 8px;color:#34D399;">Krikbuzz Live</h2>
        <p style="margin:0 0 20px;color:#cbd5e1;font-size:14px;">Use this one-time verification code to sign in to your account:</p>
        <div style="background:#0A1120;border:1px solid #1E293B;border-radius:12px;padding:18px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#ffffff;">
          ${code}
        </div>
        <p style="margin:20px 0 0;color:#94a3b8;font-size:12px;">This code expires in 10 minutes. If you didn&apos;t request this code, ignore this email.</p>
      </div>
    `,
  });

  return { sentViaSmtp: true };
}
