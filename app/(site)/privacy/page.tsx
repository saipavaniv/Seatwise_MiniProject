import type { Metadata } from "next";

import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Privacy notice" };

export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <div className="eyebrow">Privacy notice · Digital Personal Data Protection Act, 2023</div>
      <h1 className="mt-2 display text-[34px] font-medium">How {BRAND.name} handles your data</h1>
      <div className="prose-sw mt-6">
        <h2>What we collect, and why</h2>
        <ul>
          <li><strong>Account</strong>: name and email from Google sign-in. To run your account.</li>
          <li><strong>Profile</strong>: ranks, marks, category, preferred courses and states, budget, phone, year of birth. To match you with seats and, if you choose, with colleges.</li>
          <li><strong>Documents</strong> you upload. To verify your records.</li>
          <li><strong>Browsing on {BRAND.name}</strong>, only if you allow personalisation. To order your suggestions.</li>
          <li><strong>Consents, messages and ratings</strong>. To prove who agreed to what, and to keep colleges accountable.</li>
        </ul>
        <h2 id="cookies">Cookies</h2>
        <p>Essential cookies keep you signed in. With your permission, one first-party cookie (<code>sw_aid</code>, a random identifier) links the pages you view so we can score your interest in courses and colleges. We do not use advertising cookies or share browsing data with anyone. Change your choice any time with “Cookie settings” in the footer; turning personalisation off deletes the anonymous history from this browser.</p>
        <h2>Who sees what</h2>
        <p>Colleges never see your name, phone or email unless you accept their offer and choose those fields, or you turned on “open profile”. Each time a college opens your details you are notified, and the opening is recorded. Before that they see only bands (rank, marks, budget), your courses, home state and score band. Your category is not shown to colleges unless you share your marks and ranks.</p>
        <h2>Your phone number is encrypted</h2>
        <p>Your phone number is stored encrypted (AES-256). Seatwise admins cannot see it: admin screens show only your name and a masked email. It is decrypted at one moment only, for one college: after you said yes to that college, chose to share your phone, and the college opened your details. You can see every college that holds your details, and withdraw at any time.</p>
        <h2>Report a college</h2>
        <p>If a college harasses you, calls too often, asks for money to hold a seat, misleads you or misuses your details, use “Report this college” on its offer or on your Privacy and sharing page. Only Seatwise reads your report. The college receives an anonymous warning and never learns who reported; repeated reports pause its offers.</p>
        <h2>Children</h2>
        <p>If you are under 18, we do not track your browsing and colleges cannot find you until a parent or guardian approves through a link we email them.</p>
        <h2>Your rights</h2>
        <p>Download all your data, correct your profile, withdraw any consent, or delete your account from Privacy and sharing. Withdrawn consents stop college access immediately. Write to the Grievance Officer at {BRAND.supportEmail}; we reply within 7 days. You may also approach the Data Protection Board of India.</p>
        <h2>Retention</h2>
        <p>Profile data is kept while your account exists. Browsing events older than 120 days are not used. Consent and payment records are kept for 7 years for legal reasons.</p>
      </div>
    </div>
  );
}
