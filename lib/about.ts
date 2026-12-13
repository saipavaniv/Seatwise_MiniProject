/**
 * "About me": up to 300 characters that colleges read before the student has agreed to share anything.
 * It must stay anonymous, so anything that looks like a way to contact the student is refused.
 */
export const ABOUT_MAX = 300;

const CONTACT = [
  /[\w.+-]+@[\w-]+\.[\w.]+/, // email
  /(?:\+?\d[\s-]?){10,}/, // 10+ digits, allowing spaces or dashes (phone numbers; "2023-2024" is only 8)
  /\b(?:https?:\/\/|www\.)\S+/i, // links
  /\b[a-z0-9-]{2,}\.(?:com|in|org|net|me|io|co)\b/i, // bare domains (two or more characters first, so "B.Com" is fine)
  /(?:^|\s)@[a-z0-9_.]{3,}/i, // social handles
  /\b(?:whats\s?app|insta(?:gram)?|telegram|snapchat|gmail|facebook|linkedin\.com)\b/i,
];

export function checkAboutMe(raw: string | null | undefined): { ok: true; text: string | null } | { ok: false; error: string } {
  const text = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!text) return { ok: true, text: null };
  if (text.length > ABOUT_MAX) return { ok: false, error: `Keep “About me” to ${ABOUT_MAX} characters.` };
  if (CONTACT.some((re) => re.test(text))) return { ok: false, error: "Please remove contact details (phone, email, links or social handles) from “About me”. Colleges get those only if you accept their offer." };
  return { ok: true, text };
}
