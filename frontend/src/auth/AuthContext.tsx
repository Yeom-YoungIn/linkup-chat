/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { api } from '../api/client';
import { clearToken, getToken, setToken } from '../lib/storage';
import type { User } from '../types/domain';

interface AuthContextValue {
  token: string | null;
  user: User | null;
  booting: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, nickname: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setTokenState] = useState<string | null>(() => getToken());
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(() => Boolean(getToken()));

  useEffect(() => {
    let active = true;
    if (!token) {
      return () => {
        active = false;
      };
    }

    api
      .me()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        clearToken();
        if (active) {
          setTokenState(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setBooting(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.login({ email, password });
    setToken(response.accessToken);
    setTokenState(response.accessToken);
    setUser(response.user);
    setBooting(false);
  }, []);

  const signup = useCallback(async (email: string, password: string, nickname: string) => {
    const response = await api.signup({ email, password, nickname });
    setToken(response.accessToken);
    setTokenState(response.accessToken);
    setUser(response.user);
    setBooting(false);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setTokenState(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ token, user, booting, login, signup, logout }),
    [booting, login, logout, signup, token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
