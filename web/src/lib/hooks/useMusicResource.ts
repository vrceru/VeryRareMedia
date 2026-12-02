"use client";

import { useEffect, useState } from "react";

type Result<T> =
  | { status: "ready"; data: T }
  | { status: "loading" | "missing" | "error" };

type Reader<T> = (response: Response, url: string, signal: AbortSignal) => Promise<T>;
const readJson = <T,>(response: Response): Promise<T> => response.json();

export function useMusicResource<T>(url: string | null, read: Reader<T> = readJson): Result<T> {
  const [result, setResult] = useState<{ url: string; result: Result<T> } | null>(null);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    async function load(path: string) {
      const response = await fetch(path, { signal: controller.signal });
      const result: Result<T> = response.ok
        ? { status: "ready", data: await read(response, path, controller.signal) }
        : { status: response.status === 404 ? "missing" : "error" };
      if (!controller.signal.aborted) setResult({ url: path, result });
    }
    load(url).catch(() => {
      if (!controller.signal.aborted) setResult({ url, result: { status: "error" } });
    });
    return () => controller.abort();
  }, [url, read]);

  return result && result.url === url ? result.result : { status: "loading" };
}
