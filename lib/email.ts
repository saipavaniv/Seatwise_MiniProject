import "server-only";

import { BRAND, siteUrl } from "@/lib/brand";

import nodemailer from "nodemailer";

/** True when this server can actually deliver email (Resend or SMTP is configured). */
export const emailConfigured = () => !!(process.env.RESEND_API_KEY || process.env.SMTP_URL);

/**
 * Transactional email, through whichever is configured:
 *   RESEND_API_KEY  Resend (https://resend.com), needs a verified sending domain;
 *   SMTP_URL        any SMTP server, e.g. Gmail with an app password:
 *                   smtps://you%40gmail.com:APP_PASSWORD@smtp.gmail.com:465   (the @ in the address written as %40)
 * With neither, the email is written to the server log (development only), so nothing silently disappears.
 * Links are never shown on screen instead: an approval link meant for a parent must reach only the parent.
 */
export async function sendEmail(to: string, subject: string, text: string, link?: { label: string; href: string }) {
  const key = process.env.RESEND_API_KEY;
  const smtp = process.env.SMTP_URL;
  const from = process.env.EMAIL_FROM || `${BRAND.name} <no-reply@${BRAND.domain}>`;
  const url = link ? (link.href.startsWith("http") ? link.href : `${siteUrl()}${link.href}`) : null;
  if (!key && !smtp) {
    if (process.env.NODE_ENV !== "production") console.info(`[email:not-sent] to=${to} subject="${subject}"${url ? ` link=${url}` : ""}`);
    else console.warn(`[email:not-sent] no RESEND_API_KEY or SMTP_URL configured; subject="${subject}"`);
    return { sent: false };
  }
  const html = `<div style="font-family:Georgia,serif;color:#221a16;max-width:520px;line-height:1.6">
<p style="font-size:20px;color:#7b1e2e;margin:0 0 16px">${BRAND.name}</p>
${text.split("\n").map((l) => `<p style="font-family:Arial,sans-serif;font-size:14px;margin:0 0 12px">${escapeHtml(l)}</p>`).join("")}
${url ? `<p><a href="${url}" style="display:inline-block;background:#7b1e2e;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-family:Arial,sans-serif;font-size:14px">${escapeHtml(link!.label)}</a></p>` : ""}
<p style="font-family:Arial,sans-serif;font-size:12px;color:#6b5f56;margin-top:24px">You get this email because of your ${BRAND.name} account. Manage what colleges can see in Privacy and sharing.</p></div>`;
  const plain = url ? `${text}\n\n${link!.label}: ${url}` : text;
  if (!key) {
    try {
      await nodemailer.createTransport(smtp).sendMail({ from: process.env.EMAIL_FROM || from, to, subject, html, text: plain });
      return { sent: true };
    } catch (e) {
      console.error(`[email:failed] SMTP ${(e as Error).message}`);
      return { sent: false };
    }
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, text: url ? `${text}\n\n${link!.label}: ${url}` : text }),
  });
  if (!res.ok) console.error(`[email:failed] ${res.status} ${await res.text()}`);
  return { sent: res.ok };
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
