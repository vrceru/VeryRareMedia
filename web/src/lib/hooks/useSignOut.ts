"use client";

import { useRef, useState } from "react";

export function useSignOut() {
  const pending = useRef(false);
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");

  async function signOut() {
    if (pending.current) return;
    pending.current = true;
    setStatus("pending");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Sign-out failed");
      window.location.replace("/signin");
    } catch {
      pending.current = false;
      setStatus("error");
    }
  }

  return { signOut, status };
}
