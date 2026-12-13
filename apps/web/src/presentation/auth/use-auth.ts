import { useEffect, useSyncExternalStore } from "react";

import { useAuthSession } from "../application-context";

export function useAuth() {
  const session = useAuthSession();
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  useEffect(() => session.start(), [session]);
  useEffect(() => {
    const check = () => {
      // Keep an already verified workspace editable offline. Auth events and
      // the session expiry timer remain authoritative while disconnected.
      if (
        document.visibilityState === "visible" &&
        (navigator.onLine || session.getSnapshot().status !== "signed-in")
      ) {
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
