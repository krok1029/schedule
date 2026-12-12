import { useEffect, useSyncExternalStore } from "react";

import { useAuthSession } from "../application-context";

export function useAuth() {
  const session = useAuthSession();
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  useEffect(() => session.start(), [session]);
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") {
        void session.check();
      }
    };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session]);
  return { state, signIn: session.signIn, signOut: session.signOut, check: session.check };
}
