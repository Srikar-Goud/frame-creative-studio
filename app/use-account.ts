"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { authConfigured, browserClient } from "./supabase";

export function useAccount() {
  const [client] = useState(browserClient);
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(authConfigured);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!client) return;
    let active = true;
    let revision = 0;
    let timer: ReturnType<typeof setTimeout>;
    if (new URL(location.href).searchParams.get("auth") === "failed") {
      setError("Google sign-in could not be completed.");
      history.replaceState(null, "", location.pathname + location.hash);
    }
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event) => {
      const version = ++revision;
      clearTimeout(timer);
      if (event === "SIGNED_OUT") {
        setUser(null);
        setChecking(false);
        return;
      }
      // Run getUser outside the auth callback to avoid lock re-entry.
      timer = setTimeout(async () => {
        try {
          const { data, error } = await client.auth.getUser();
          if (!active || version !== revision) return;
          if (error && error.name !== "AuthSessionMissingError") {
            if (error.status === 401 || error.status === 403) setUser(null);
            setError("Could not verify your account. Refresh to try again.");
          } else {
            setUser(data.user);
          }
        } catch {
          if (active && version === revision)
            setError("Could not verify your account.");
        } finally {
          if (active && version === revision) setChecking(false);
        }
      }, 0);
    });
    return () => {
      active = false;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [client]);

  async function signIn() {
    setError("");
    try {
      const { error } = await client!.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: new URL("/auth/callback", location.origin).href,
        },
      });
      if (error) throw error;
    } catch {
      setError("Could not start Google sign-in.");
    }
  }
  async function signOut() {
    setError("");
    try {
      const { error } = await client!.auth.signOut({ scope: "local" });
      if (error) throw error;
      setUser(null);
    } catch {
      setError("Could not sign out. Try again.");
    }
  }
  return { client, user, checking, error, signIn, signOut };
}
