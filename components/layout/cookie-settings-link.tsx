"use client";

export function CookieSettingsLink() {
  return (
    <button type="button" className="text-sm underline-offset-2 opacity-80 hover:underline hover:opacity-100" onClick={() => window.dispatchEvent(new Event("sw:cookie-settings"))}>
      Cookie settings
    </button>
  );
}
