import { readFile } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { audit } from "@/lib/audit";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

/** Lets an admin open a student's uploaded document to check it. Every view is audited. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (session?.user?.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await params;
  const rec = await db.studentRecord.findUnique({ where: { id } });
  if (!rec?.fileName) return NextResponse.json({ error: "not found" }, { status: 404 });
  // Documents live in the database. Files uploaded by older versions were written to disk; read those as a fallback.
  let buf: Uint8Array | null = rec.fileData ? new Uint8Array(rec.fileData) : null;
  if (!buf) {
    const base = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
    const disk = await readFile(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ base, rec.studentId, path.basename(rec.fileName))).catch(() => null);
    buf = disk ? new Uint8Array(disk) : null;
  }
  if (!buf) return NextResponse.json({ error: "file missing" }, { status: 404 });
  await audit(session.user.id, "record.viewed", "StudentRecord", id);
  const type = rec.fileMime ?? (rec.fileName.endsWith(".pdf") ? "application/pdf" : rec.fileName.endsWith(".png") ? "image/png" : "image/jpeg");
  return new NextResponse(buf as BodyInit, { headers: { "content-type": type, "content-disposition": "inline", "x-content-type-options": "nosniff", "cache-control": "private, no-store" } });
}
