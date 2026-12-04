import React, { createContext, useContext, useState, useCallback } from 'react';
import { api, setAuthToken } from '../lib/api';
import type { DietaryPreference, UserProfile } from '../shared/types';

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  guestPreferences: DietaryPreference[];
  setGuestPreferences: (prefs: DietaryPreference[]) => void;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    dietaryPreferences: DietaryPreference[];
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: (updated: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [guestPreferences, setGuestPreferences] = useState<DietaryPreference[]>(['balanced']);

  const login = useCallback(async (email: string, password: string) => {
    const session = await api.login({ email, password });
    setAuthToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      dietaryPreferences: DietaryPreference[];
    }) => {
      const session = await api.register(payload);
      setAuthToken(session.token);
      setUser(session.user);
      return session.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on client logout
    }
    setAuthToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback((updated: UserProfile) => {
    setUser(updated);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        guestPreferences,
        setGuestPreferences,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
