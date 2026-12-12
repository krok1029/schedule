import { isPublicKey } from "@schedule/infrastructure/public-config";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const key = loadEnv(mode, process.cwd(), "VITE_").VITE_SUPABASE_PUBLISHABLE_KEY;
  if (key && !isPublicKey(key)) {
    throw new Error("Web 僅接受 Supabase publishable 或 anon key，拒絕將管理者金鑰打包。");
  }
  return { plugins: [react(), tailwindcss()] };
});
