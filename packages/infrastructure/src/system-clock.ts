import type { AuthClock } from "@schedule/application";

export const systemClock: AuthClock = {
  nowMs: () => Date.now(),
  after(delayMs, callback) {
    const timer = setTimeout(callback, delayMs);
    return () => {
      clearTimeout(timer);
    };
  },
  defer: (callback) => queueMicrotask(callback),
};
