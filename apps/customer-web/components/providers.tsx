"use client";

import { meSchema, type Me } from "@deliup/contracts";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { OfflineBanner, Toaster } from "@deliup/ui";
import { useEffect, useState, type ReactNode } from "react";

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 10_000 },
      mutations: { retry: 0 },
    },
  });
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient);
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

export function useSession() {
  return useQuery({
    queryKey: ["session"],
    retry: false,
    queryFn: async (): Promise<Me | null> => {
      const response = await fetch("/api/auth/session");
      if (response.status === 401) return null;
      if (!response.ok) throw new Error("Não foi possível ler a sessão.");
      return meSchema.parse(await response.json());
    },
  });
}

export function useOnline() {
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
  return online;
}
