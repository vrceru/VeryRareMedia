"use client";

import { useState, type FormEvent } from "react";

type FormState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "success" }
  | { status: "error"; message: string };

export default function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [state, setState] = useState<FormState>({ status: "idle" });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      setState({ status: "error", message: "New passwords don't match." });
      return;
    }

    setState({ status: "submitting" });

    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setState({ status: "error", message: data.error ?? "Something went wrong." });
        return;
      }

      setState({ status: "success" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setState({ status: "error", message: "Couldn't reach the server." });
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.02] p-6 sm:p-8"
    >
      <h2 className="text-lg font-semibold text-white">Change Password</h2>

      <div>
        <label htmlFor="current-password" className="mb-2 block text-sm font-medium text-white/80">
          Current password
        </label>
        <input
          id="current-password"
          type="password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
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
            outline-none
            transition
            focus:border-[#D4AF37]/50
          "
        />
      </div>

      <div>
        <label htmlFor="new-password" className="mb-2 block text-sm font-medium text-white/80">
          New password
        </label>
        <input
          id="new-password"
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          required
          minLength={8}
          className="
            w-full
            rounded-lg
            border
            border-white/15
            bg-black/30
            px-4
            py-3
            text-white
            outline-none
            transition
            focus:border-[#D4AF37]/50
          "
        />
      </div>

      <div>
        <label htmlFor="confirm-password" className="mb-2 block text-sm font-medium text-white/80">
          Confirm new password
        </label>
        <input
          id="confirm-password"
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
          minLength={8}
          className="
            w-full
            rounded-lg
            border
            border-white/15
            bg-black/30
            px-4
            py-3
            text-white
            outline-none
            transition
            focus:border-[#D4AF37]/50
          "
        />
      </div>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={state.status === "submitting"}
          className="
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
          {state.status === "submitting" ? "Saving…" : "Save Password"}
        </button>

        {state.status === "success" && (
          <p className="text-sm text-green-400">Password changed.</p>
        )}
        {state.status === "error" && <p className="text-sm text-red-400">{state.message}</p>}
      </div>
    </form>
  );
}
