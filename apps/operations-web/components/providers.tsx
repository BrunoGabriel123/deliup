"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { OfflineBanner, Toaster } from "@deliup/ui";
import { useEffect, useState, type ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 10_000 },
          mutations: { retry: 0 },
        },
      }),
  );
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <QueryClientProvider client={client}>
      <OfflineBanner online={online} />
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
