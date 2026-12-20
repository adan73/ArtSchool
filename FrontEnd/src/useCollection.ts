import { useEffect, useState } from "react";

export default function useCollection<T>(load: (signal: AbortSignal) => Promise<T[]>, enabled = true) {
  const [items, setItems] = useState<T[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    let active = true;
    load(controller.signal).then(data => {
      if (!Array.isArray(data)) throw new Error("Invalid list");
      if (active) {
        setItems(data);
        setStatus("ready");
      }
    }).catch(() => {
      if (active) setStatus("error");
    }).finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt, enabled, load]);
  return {items, loading: status === "loading", error: status === "error", retry: () => { setStatus("loading"); setAttempt(n => n + 1); }};
}