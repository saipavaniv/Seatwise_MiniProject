"use client";

import type { IntentType } from "./engine";

export function hasPersonalisation() {
  return typeof document !== "undefined" && /(?:^|; )sw_consent=p1/.test(document.cookie);
}

/** Fire-and-forget. Does nothing unless the visitor allowed personalisation. */
export function track(type: IntentType, data: { institutionId?: string; programmeId?: string; branch?: string; state?: string } = {}) {
  if (!hasPersonalisation()) return;
  void fetch("/api/intent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type, ...data }), keepalive: true }).catch(() => {});
}
