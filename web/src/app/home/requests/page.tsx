"use client";

import { useState, type FormEvent } from "react";

const MEDIA_TYPES = ["Movie", "Series", "Anime", "Music", "Other"] as const;
type MediaType = (typeof MEDIA_TYPES)[number];

type SubmitState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "sent" }
  | { status: "not_configured" }
  | { status: "error"; message: string };

export default function RequestsPage() {
  const [title, setTitle] = useState("");
  const [mediaType, setMediaType] = useState<MediaType>("Movie");
  const [notes, setNotes] = useState("");
  const [state, setState] = useState<SubmitState>({ status: "idle" });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || state.status === "submitting") return;

    setState({ status: "submitting" });

    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, mediaType, notes }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        status?: string;
        error?: string;
      };

      if (!response.ok) {
        setState({ status: "error", message: data.error ?? "Something went wrong." });
        return;
      }

      if (data.status === "not_configured") {
        setState({ status: "not_configured" });
      } else {
        setState({ status: "sent" });
        setTitle("");
        setNotes("");
      }
    } catch {
      setState({ status: "error", message: "Couldn't reach the server." });
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Requests</h1>
      <p className="mt-2 text-white/60">
        Ask for something to be added to the library. Requests go straight to VeryRareBot for
        triage.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 space-y-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6 sm:p-8"
      >
        <div>
          <label htmlFor="request-title" className="mb-2 block text-sm font-medium text-white/80">
            Title
          </label>
          <input
            id="request-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Attack on Titan, Dune (2021)..."
            required
            className="
              w-full
              rounded-lg
              border
              border-white/15
              bg-black/30
              px-4
              py-3
              text-white
              placeholder:text-white/30
              outline-none
              transition
              focus:border-[#D4AF37]/50
            "
          />
        </div>

        <div>
          <span className="mb-2 block text-sm font-medium text-white/80">Type</span>
          <div className="flex flex-wrap gap-2">
            {MEDIA_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setMediaType(type)}
                aria-pressed={mediaType === type}
                className={`
                  rounded-full
                  border
                  px-4
                  py-2
                  text-sm
                  font-medium
                  transition
                  ${
                    mediaType === type
                      ? "border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#D4AF37]"
                      : "border-white/15 text-white/60 hover:border-white/30 hover:text-white"
                  }
                `}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="request-notes" className="mb-2 block text-sm font-medium text-white/80">
            Notes <span className="text-white/40">(optional)</span>
          </label>
          <textarea
            id="request-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            placeholder="Specific season, quality, source — anything that helps."
            className="
              w-full
              resize-none
              rounded-lg
              border
              border-white/15
              bg-black/30
              px-4
              py-3
              text-white
              placeholder:text-white/30
              outline-none
              transition
              focus:border-[#D4AF37]/50
            "
          />
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={state.status === "submitting" || !title.trim()}
            className="
              flex
              items-center
              gap-2
              rounded-full
              bg-white
              px-8
              py-3
              text-sm
              font-semibold
              text-black
              transition
              hover:bg-white/90
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            {state.status === "submitting" ? "Sending…" : "Submit Request"}
          </button>

          {state.status === "sent" && (
            <p className="text-sm text-green-400">Sent to VeryRareBot.</p>
          )}
          {state.status === "not_configured" && (
            <p className="text-sm text-[#D4AF37]">
              Request logged — VeryRareBot isn&apos;t connected yet.
            </p>
          )}
          {state.status === "error" && <p className="text-sm text-red-400">{state.message}</p>}
        </div>
      </form>
    </div>
  );
}
