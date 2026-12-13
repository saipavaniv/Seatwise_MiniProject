import type { Metadata } from "next";

import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Terms of use" };

export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <div className="eyebrow">Terms of use</div>
      <h1 className="mt-2 display text-[34px] font-medium">Terms</h1>
      <div className="prose-sw mt-6">
        <h2>Information, not a guarantee</h2>
        <p>Admission chances are estimates from past JoSAA data. Seats are allotted only by the official counselling authorities. Always confirm cut-offs, fees and deadlines with the institution and counselling body.</p>
        <h2>Students</h2>
        <p>Give accurate information. Offers are invitations from colleges; accepting one on {BRAND.name} shares your chosen details and does not reserve a seat.</p>
        <h2>Colleges</h2>
        <p>Only verified staff may act for an institution. Contact students only about admission to your institution, only while their consent is active, and identify yourself as calling through {BRAND.name}. Do not export, resell or reuse student data. Credits are non-refundable except under the 48-hour credit-back rule or where the law requires. We may pause or close accounts that students report as spam.</p>
        <h2>Payments</h2>
        <p>Processed by Razorpay. Prices exclude GST. Invoices are issued to the institution.</p>
      </div>
    </div>
  );
}
