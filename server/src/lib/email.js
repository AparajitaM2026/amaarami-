import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.hostinger.com",
  port: Number(process.env.SMTP_PORT) || 465,
  secure: process.env.SMTP_SECURE !== "false", // true for 465
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmail({ to, subject, html, text }) {
  try {
    const fromName = process.env.SMTP_FROM_NAME || "BinodanPlus";
    const fromEmail = process.env.SMTP_FROM_EMAIL || "support@musiqaalnour.com";

    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      text: text || html?.replace(/<[^>]+>/g, ""),
      html,
    });

    console.log(`📧 [Email Sent] Successfully delivered to ${to} (MessageId: ${info.messageId})`);
    return { ok: true, messageId: info.messageId };
  } catch (err) {
    console.error(`❌ [Email Error] Failed to send email to ${to}:`, err.message);
    return { ok: false, error: err.message };
  }
}

/**
 * Outside production, keep a copy of auth emails in the admin Dev Mailbox
 * (/admin/system/dev-mailbox) so codes can be read even when SMTP is down.
 */
async function mirrorToDevMailbox({ to, subject, text }) {
  if (process.env.NODE_ENV === "production") return;
  try {
    const { adminStore } = await import("./adminStore.js");
    const mailbox = adminStore.get("dev_mailbox") || [];
    mailbox.unshift({
      id: `msg_${Date.now()}`,
      channel: "email",
      recipient: to,
      subject,
      body: text,
      created_at: new Date().toISOString(),
    });
    adminStore.set("dev_mailbox", mailbox.slice(0, 200));
  } catch (err) {
    console.warn("[DevMailbox] Could not store message:", err.message);
  }
}

function authEmailShell(heading, bodyHtml) {
  return `
    <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; background: #0b0b0f; color: #f5f5f7; border-radius: 12px;">
      <p style="margin: 0 0 20px; font-weight: 800; letter-spacing: 0.24em; color: #f5b400;">AMAARAMI</p>
      <h2 style="margin: 0 0 12px; font-size: 20px;">${heading}</h2>
      ${bodyHtml}
      <p style="color: #71717a; font-size: 12px; border-top: 1px solid #2a2a35; padding-top: 16px; margin-top: 28px;">
        If you didn't request this, you can ignore this email.
      </p>
    </div>`;
}

export async function sendVerificationCodeEmail(email, code) {
  const subject = "Your AmaarAmi verification code";
  const text = `Your AmaarAmi verification code is ${code}. It expires in 10 minutes.`;
  await mirrorToDevMailbox({ to: email, subject, text });
  return sendEmail({
    to: email,
    subject,
    text,
    html: authEmailShell(
      "Confirm your email",
      `<p style="color: #a1a1aa; line-height: 1.6;">Enter this code to finish creating your account. It expires in 10 minutes.</p>
       <p style="font-size: 32px; font-weight: 800; letter-spacing: 0.3em; color: #f5b400; margin: 20px 0;">${code}</p>`,
    ),
  });
}

export async function sendPasswordResetEmail(email, link) {
  const subject = "Reset your AmaarAmi password";
  const text = `Reset your AmaarAmi password with this link (valid for 1 hour): ${link}`;
  await mirrorToDevMailbox({ to: email, subject, text });
  return sendEmail({
    to: email,
    subject,
    text,
    html: authEmailShell(
      "Reset your password",
      `<p style="color: #a1a1aa; line-height: 1.6;">Use the button below to choose a new password. The link is valid for 1 hour and works once.</p>
       <p style="margin: 24px 0;"><a href="${link}" style="background: #f5b400; color: #0b0b0f; padding: 12px 24px; text-decoration: none; border-radius: 999px; font-weight: 700; display: inline-block;">Reset password</a></p>`,
    ),
  });
}

export async function sendWelcomeEmail(email, name = "Subscriber") {
  return sendEmail({
    to: email,
    subject: "Welcome to BinodanPlus! 🎬 Your Streaming Journey Begins",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #0f1014; color: #fff; border-radius: 8px;">
        <h1 style="color: #e50914; margin-top: 0;">BinodanPlus</h1>
        <h2>Welcome, ${name}!</h2>
        <p style="color: #cbd5e1; line-height: 1.6;">
          Your account has been created successfully. You now have access to unlimited movies, original series, 24x7 Live TV channels, and Bengali Music Shorts.
        </p>
        <div style="margin: 24px 0;">
          <a href="http://localhost:5174/login" style="background: #e50914; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">
            Start Watching Now
          </a>
        </div>
        <p style="color: #64748b; font-size: 13px; border-top: 1px solid #1e293b; padding-top: 16px;">
          Need assistance? Reply directly to this email or visit our Help Center.<br/>
          &copy; 2026 BinodanPlus / OTT Solutions Private Limited.
        </p>
      </div>
    `,
  });
}
