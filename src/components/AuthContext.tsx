"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AUTH_STORAGE_KEY, authApi, getStoredAuth } from "@/lib/api";
import type { AuthConfig, AuthResponse } from "@/lib/types";

interface AuthContextValue {
  auth: AuthConfig;
  hydrated: boolean;
  hasCredential: boolean;
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  updateAuth: (next: Partial<AuthConfig>) => void;
  setSession: (res: AuthResponse) => void;
  logout: () => void;
  clearAuth: () => void;
}

const DEFAULT_AUTH: AuthConfig = {
  mode: "none",
  token: "",
  apiKey: "",
  studentId: "",
  user: null,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthConfig>(DEFAULT_AUTH);
  const [hydrated, setHydrated] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const persist = useCallback((next: AuthConfig) => {
    setAuth(next);
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(() => {
      const stored = getStoredAuth();
      setAuth(stored);
      setHydrated(true);

      // Refresh user profile if a JWT is stored without user details
      if (stored.mode === "jwt" && stored.token && !stored.user) {
        authApi
          .me(stored.token)
          .then((user) => {
            if (cancelled) return;
            const isStudent = user.roles.includes("ROLE_STUDENT");
            const next: AuthConfig = {
              ...stored,
              user,
              studentId: isStudent ? user.id : stored.studentId,
            };
            persist(next);
          })
          .catch(() => {
            // Leave stored state intact; user can re-authenticate on 401
          });
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [persist]);

  const updateAuth = useCallback((partial: Partial<AuthConfig>) => {
    setAuth((prev) => {
      const next: AuthConfig = { ...prev, ...partial };
      try {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const setSession = useCallback(
    (res: AuthResponse) => {
      const isStudent = res.user.roles.includes("ROLE_STUDENT");
      setAuth((prev) => {
        const next: AuthConfig = {
          mode: "jwt",
          token: res.accessToken,
          apiKey: prev.apiKey,
          studentId: isStudent ? res.user.id : prev.studentId,
          user: res.user,
        };
        try {
          window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    []
  );

  const logout = useCallback(() => {
    persist(DEFAULT_AUTH);
  }, [persist]);

  const clearAuth = useCallback(() => {
    persist(DEFAULT_AUTH);
  }, [persist]);

  const openModal = useCallback(() => setIsModalOpen(true), []);
  const closeModal = useCallback(() => setIsModalOpen(false), []);

  const hasCredential =
    (auth.mode === "jwt" && auth.token.trim().length > 0) ||
    (auth.mode === "apiKey" && auth.apiKey.trim().length > 0);

  return (
    <AuthContext.Provider
      value={{
        auth,
        hydrated,
        hasCredential,
        isModalOpen,
        openModal,
        closeModal,
        updateAuth,
        setSession,
        logout,
        clearAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
