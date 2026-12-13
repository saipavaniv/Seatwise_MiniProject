import { readFileSync } from "node:fs";

/** Small RFC 4180 CSV reader (quoted fields, embedded commas and quotes). Returns objects keyed by header. */
export function readCsv(path: string): Record<string, string>[] {
  const text = readFileSync(path, "utf8").replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else q = false;
      } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  if (!header) return [];
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

export const int = (s: string | undefined) => (s && s.trim() !== "" && !Number.isNaN(Number(s)) ? Math.round(Number(s)) : null);
export const num = (s: string | undefined) => (s && s.trim() !== "" && !Number.isNaN(Number(s)) ? Number(s) : null);
export const str = (s: string | undefined) => (s && s.trim() !== "" && s.trim() !== "-" && s.toLowerCase() !== "nan" ? s.trim() : null);
