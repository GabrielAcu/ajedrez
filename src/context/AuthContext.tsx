"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { Profile } from "@/lib/types";

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (username: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    username: string,
    password: string,
    displayName: string,
    avatarEmoji: string
  ) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  addCloudXp: (xpDelta: number) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  profile: null,
  loading: true,
  isConfigured: false,
  signIn: async () => ({ error: "No configurado" }),
  signUp: async () => ({ error: "No configurado" }),
  signOut: async () => {},
  refreshProfile: async () => {},
  addCloudXp: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isConfigured, setIsConfigured] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setIsConfigured(Boolean(data.configured));
      setProfile(data.profile || null);
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const signIn = async (username: string, password: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data.error || "Error al iniciar sesión" };
    }
    setProfile(data.profile);
    return { error: null };
  };

  const signUp = async (
    username: string,
    password: string,
    displayName: string,
    avatarEmoji: string
  ) => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, displayName, avatarEmoji }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data.error || "Error al crear cuenta" };
    }
    setProfile(data.profile);
    return { error: null };
  };

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setProfile(null);
  };

  const addCloudXp = async (xpDelta: number) => {
    if (!profile) return;
    try {
      const res = await fetch("/api/profile/xp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xpDelta }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.profile) setProfile(data.profile);
      }
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        isConfigured,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        addCloudXp,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
