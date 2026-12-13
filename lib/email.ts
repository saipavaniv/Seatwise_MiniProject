import "server-only";

import { BRAND, siteUrl } from "@/lib/brand";

/**
 * Transactional email through Resend (https://resend.com). Set RESEND_API_KEY and EMAIL_FROM.
 * Without a key, emails are written to the server log instead, so nothing silently disappears.
 */
export async function sendEmail(to: string, subject: string, text: string, link?: { label: string; href: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || `${BRAND.name} <no-reply@${BRAND.domain}>`;
  const url = link ? (link.href.startsWith("http") ? link.href : `${siteUrl()}${link.href}`) : null;
  if (!key) {
    console.info(`[email:not-sent] to=${to} subject="${subject}"${url ? ` link=${url}` : ""}`);
    return { sent: false };
  }
  const html = `<div style="font-family:Georgia,serif;color:#221a16;max-width:520px;line-height:1.6">
<p style="font-size:20px;color:#7b1e2e;margin:0 0 16px">${BRAND.name}</p>
${text.split("\n").map((l) => `<p style="font-family:Arial,sans-serif;font-size:14px;margin:0 0 12px">${escapeHtml(l)}</p>`).join("")}
${url ? `<p><a href="${url}" style="display:inline-block;background:#7b1e2e;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-family:Arial,sans-serif;font-size:14px">${escapeHtml(link!.label)}</a></p>` : ""}
<p style="font-family:Arial,sans-serif;font-size:12px;color:#6b5f56;margin-top:24px">You get this email because of your ${BRAND.name} account. Manage what colleges can see in Privacy and sharing.</p></div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, text: url ? `${text}\n\n${link!.label}: ${url}` : text }),
  });
  if (!res.ok) console.error(`[email:failed] ${res.status} ${await res.text()}`);
  return { sent: res.ok };
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
