"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { sendMessage } from "@/app/actions/messages";
import { cn, fmtDateTime } from "@/lib/utils";

import { Button } from "./button";

export function Chat({ consentId, me, messages, closed }: { consentId: string; me: "student" | "institution"; messages: { id: string; fromRole: string; body: string; createdAt: string }[]; closed?: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="flex h-[520px] flex-col rounded-lg border border-rule bg-paper">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? <p className="py-10 text-center text-sm text-muted">No messages yet.</p> : null}
        {messages.map((m) => (
          <div key={m.id} className={cn("max-w-[80%]", m.fromRole === me ? "ml-auto text-right" : "")}>
            <div className={cn("inline-block rounded-lg px-3 py-2 text-left text-sm leading-relaxed", m.fromRole === me ? "bg-brand text-white" : "bg-wash text-ink")}>{m.body}</div>
            <div className="mt-1 font-mono text-[10px] text-subtle">{fmtDateTime(m.createdAt)}</div>
          </div>
        ))}
      </div>
      {closed ? (
        <div className="border-t border-rule px-4 py-3 text-sm text-muted">{closed}</div>
      ) : (
        <form
          className="flex gap-2 border-t border-rule p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            start(async () => {
              await sendMessage(consentId, text);
              setText("");
              router.refresh();
            });
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message" className="h-10 flex-1 rounded-md border border-rule-strong px-3 text-sm focus:border-ink focus:outline-none" maxLength={2000} />
          <Button disabled={pending}>Send</Button>
        </form>
      )}
    </div>
  );
}
