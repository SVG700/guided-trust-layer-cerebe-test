// A tiny bridge between Mitra and whichever page is open.
// A page subscribes to the commands it can handle and returns what Mitra should say (a REPLY key), or null.
import { useEffect, useRef } from "react";
import type { Command } from "./mitra";

type Handler = (c: Command) => string | null | Promise<string | null>;
const handlers = new Set<{ current: Handler }>();
let queued: { cmd: Command; at: number; reply: (k: string | null) => void } | null = null;

export async function dispatch(cmd: Command): Promise<string | null> {
  for (const h of handlers) {
    const r = await h.current(cmd);
    if (r !== null) return r;
  }
  return null;
}

// For commands that need a page that isn't open yet: Mitra navigates, then the page picks it up on mount.
export function queue(cmd: Command, reply: (k: string | null) => void) {
  queued = { cmd, at: Date.now(), reply };
}

export function useCommands(handler: Handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    handlers.add(ref);
    if (queued && Date.now() - queued.at < 4000) {
      const q = queued;
      queued = null;
      void Promise.resolve(ref.current(q.cmd)).then(q.reply);
    }
    return () => { handlers.delete(ref); };
  }, []);
}
