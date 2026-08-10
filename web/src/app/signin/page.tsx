"use client";

import { useState, type FormEvent } from "react";
import AuthLayout from "@/components/auth/AuthLayout";
import AuthCard from "@/components/auth/AuthCard";
import AuthInput from "@/components/auth/AuthInput";
import AuthButton from "@/components/auth/AuthButton";
import DiscordIcon from "@/components/ui/DiscordIcon";

const DISCORD_INVITE_URL = "https://discord.gg/K8hShsDuCE";

export default function SigninPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        setSubmitting(false);
        return;
      }

      window.location.href = "/home";
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <AuthCard>

        <div className="mb-8 text-center">
          <h1 className="text-3xl font-semibold">
            Welcome back
          </h1>

          <p className="mt-3 text-sm text-neutral-400">
            Continue your premium streaming experience.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">

          <AuthInput
            label="Username"
            type="text"
            name="username"
            placeholder="Enter your username"
            value={username}
            onChange={setUsername}
            autoComplete="username"
            disabled={submitting}
            required
          />

          <AuthInput
            label="Password"
            type="password"
            name="password"
            placeholder="Enter your password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            disabled={submitting}
            required
          />

          {error && (
            <p className="text-sm text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="pt-4">
            <AuthButton type="submit" disabled={submitting}>
              {submitting ? "Signing in..." : "Continue"}
            </AuthButton>
          </div>

        </form>

        <div className="mt-8 flex flex-col items-center gap-2 text-center text-sm text-neutral-400">
          <p>Don&apos;t have an account?</p>

          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 font-medium text-white hover:underline"
          >
            <DiscordIcon className="h-4 w-4" />
            Request one on the VRS Discord
          </a>
        </div>

      </AuthCard>
    </AuthLayout>
  );
}
