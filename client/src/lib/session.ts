import type { SessionUser } from "@shared/listing";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "./api";

export function useSession() {
  const q = useQuery({
    queryKey: ["me"],
    queryFn: () => api<{ user: SessionUser | null }>("/auth/me").then(r => r.user),
    // Mantém o contador de mensagens não lidas em dia.
    refetchInterval: 30_000,
  });
  return { user: q.data ?? null, loading: q.isPending };
}

export function useLoginPath() {
  const { pathname, search } = useLocation();
  return `/entrar?volta=${encodeURIComponent(pathname + search)}`;
}

/** Para páginas que só existem com login: manda para /entrar e volta depois. */
export function useRequiredUser() {
  const { user, loading } = useSession();
  const login = useLoginPath(), navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate(login, { replace: true }); }, [loading, user, login, navigate]);
  return user;
}

export function useTitle(title?: string) {
  useEffect(() => { if (title) document.title = `${title} | AlugaTudo`; }, [title]);
}
