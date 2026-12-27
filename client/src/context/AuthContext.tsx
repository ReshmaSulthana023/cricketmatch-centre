'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ProfileUpdateInput, User, UserStats } from '@/types/match';
import { apiFetch } from '@/services/api';

interface SignupOptions {
  favoriteTeam?: string;
  favoritePlayer?: string;
}

export interface OtpRequestResponse {
  message: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
  sentViaSmtp: boolean;
  isExistingUser: boolean;
  devOtp?: string;
}

interface AuthContextValue {
  user: User | null;
  stats: UserStats | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  requestEmailOtp: (email: string) => Promise<OtpRequestResponse>;
  verifyEmailOtp: (email: string, otp: string, name?: string) => Promise<{ isNewUser: boolean }>;
  signup: (name: string, email: string, password: string, options?: SignupOptions) => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (input: ProfileUpdateInput) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const persistSession = (newToken: string, newUser: User) => {
    localStorage.setItem('krikbuzz_token', newToken);
    localStorage.setItem('krikbuzz_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const refreshProfile = useCallback(async () => {
    const savedToken = localStorage.getItem('krikbuzz_token');
    if (!savedToken) return;
    try {
      const data = await apiFetch<{ user: User; stats: UserStats }>('/api/auth/me');
      localStorage.setItem('krikbuzz_user', JSON.stringify(data.user));
      setUser(data.user);
      setStats(data.stats);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        localStorage.removeItem('krikbuzz_token');
        localStorage.removeItem('krikbuzz_user');
        setToken(null);
        setUser(null);
        setStats(null);
      }
    }
  }, []);

  useEffect(() => {
    const savedToken = localStorage.getItem('krikbuzz_token');
    const savedUser = localStorage.getItem('krikbuzz_user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      try {
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem('krikbuzz_user');
      }
      refreshProfile().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [refreshProfile]);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    persistSession(data.token, data.user);
    await refreshProfile();
  };

  const requestEmailOtp = async (email: string): Promise<OtpRequestResponse> => {
    return apiFetch<OtpRequestResponse>('/api/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  };

  const verifyEmailOtp = async (
    email: string,
    otp: string,
    name?: string
  ): Promise<{ isNewUser: boolean }> => {
    const data = await apiFetch<{ token: string; user: User; isNewUser: boolean }>(
      '/api/auth/otp/verify',
      {
        method: 'POST',
        body: JSON.stringify({
          email,
          otp,
          ...(name && name.trim().length >= 2 ? { name: name.trim() } : {}),
        }),
      }
    );
    persistSession(data.token, data.user);
    await refreshProfile();
    return { isNewUser: data.isNewUser };
  };

  const signup = async (
    name: string,
    email: string,
    password: string,
    options?: SignupOptions
  ) => {
    const data = await apiFetch<{ token: string; user: User }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        name,
        email,
        password,
        ...(options?.favoriteTeam ? { favoriteTeam: options.favoriteTeam } : {}),
        ...(options?.favoritePlayer ? { favoritePlayer: options.favoritePlayer } : {}),
      }),
    });
    persistSession(data.token, data.user);
    await refreshProfile();
  };

  const updateProfile = async (input: ProfileUpdateInput): Promise<User> => {
    const data = await apiFetch<{ token: string; user: User; stats: UserStats }>(
      '/api/auth/profile',
      {
        method: 'PUT',
        body: JSON.stringify(input),
      }
    );
    persistSession(data.token, data.user);
    setStats(data.stats);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('krikbuzz_token');
    localStorage.removeItem('krikbuzz_user');
    setToken(null);
    setUser(null);
    setStats(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        stats,
        token,
        loading,
        login,
        requestEmailOtp,
        verifyEmailOtp,
        signup,
        refreshProfile,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
