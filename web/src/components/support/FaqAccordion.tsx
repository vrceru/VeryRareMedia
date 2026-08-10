import type { ReactNode } from "react";

export interface FaqEntry {
  question: string;
  answer: ReactNode;
}

// Native <details>/<summary> — expand/collapse needs no client-side state at
// all, so this stays a plain server component like the rest of the page.
function FaqItem({ question, answer }: FaqEntry) {
  return (
    <details className="group rounded-xl border border-white/10 bg-white/[0.02] p-5 open:bg-white/[0.04]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-white marker:content-none">
        {question}
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0 text-white/40 transition group-open:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="mt-3 text-sm leading-relaxed text-white/60">{answer}</div>
    </details>
  );
}

export default function FaqAccordion({ entries }: { entries: FaqEntry[] }) {
  return (
    <div className="space-y-3">
      {entries.map((entry) => (
        <FaqItem key={entry.question} {...entry} />
      ))}
    </div>
  );
}
