// Configuration guard, not credential authentication. Actual access is verified by Supabase.
export function isPublicKey(key: string): boolean {
  if (key.startsWith("sb_publishable_")) {
    return true;
  }
  try {
    const payload = key.split(".")[1];
    if (!payload) {
      return false;
    }
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))).role === "anon";
  } catch {
    return false;
  }
}
