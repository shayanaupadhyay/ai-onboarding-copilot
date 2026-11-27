"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { getDataMode } from "@/lib/app-config";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  error: string | null;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function authErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.includes("missing")) return error.message;
  return "We could not load your Supabase session. Check your connection and try again.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(getDataMode() === "supabase");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getDataMode() === "local") {
      return;
    }

    let active = true;

    let client: ReturnType<typeof getSupabaseBrowserClient>;
    try {
      client = getSupabaseBrowserClient();
    } catch (clientError) {
      const errorMessage = authErrorMessage(clientError);
      window.setTimeout(() => {
        if (active) {
          setError(errorMessage);
          setLoading(false);
        }
      }, 0);
      return () => { active = false; };
    }

    client.auth.getUser().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(authErrorMessage(sessionError));
      setUser(data.user ?? null);
      setLoading(false);
    }).catch((sessionError: unknown) => {
      if (!active) return;
      setError(authErrorMessage(sessionError));
      setLoading(false);
    });

    const { data: listener } = client.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      if (active) {
        setUser(session?.user ?? null);
        setError(null);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    error,
    signOut: async () => {
      if (getDataMode() === "local") return;
      const { error: signOutError } = await getSupabaseBrowserClient().auth.signOut();
      if (signOutError) throw signOutError;
      setUser(null);
    },
  }), [error, loading, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
