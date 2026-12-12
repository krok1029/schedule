import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { createWebApplication } from "./app/create-web-application";
import { App, ServiceUnavailable } from "./presentation/App";
import { ApplicationProvider } from "./presentation/application-context";

import "./styles.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: false, refetchOnWindowFocus: true },
    mutations: { retry: false },
  },
});

const application = createWebApplication(
  { url: import.meta.env.VITE_SUPABASE_URL, key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
  () => queryClient.clear(),
);

const root = document.getElementById("root");
if (!root) {
  throw new Error("找不到應用程式容器");
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {application ? (
        <ApplicationProvider value={application}>
          <App />
        </ApplicationProvider>
      ) : (
        <ServiceUnavailable />
      )}
    </QueryClientProvider>
  </StrictMode>,
);
