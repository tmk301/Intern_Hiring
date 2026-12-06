import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { authApi, isApiError, type ApiUser } from '../lib/api';
import { isRestrictedAccount } from '../lib/roles';

type User = ApiUser;

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (userData: User, authToken: string) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  isAuthenticated: boolean;
  isLoading: boolean;
  restrictedMessage: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [restrictedMessage, setRestrictedMessage] = useState<string | null>(null);
  const lastFetchedTokenRef = useRef<string | null>(null);
  const inFlightTokenRef = useRef<string | null>(null);

  const clearSession = useCallback(async () => {
    lastFetchedTokenRef.current = null;
    inFlightTokenRef.current = null;
    await supabase.auth.signOut();
    setToken(null);
    setUser(null);
  }, []);

  const handleRestrictedSession = useCallback(async () => {
    await clearSession();
    setRestrictedMessage("auth.restrictedMessage");
  }, [clearSession]);

  const fetchUserProfile = useCallback(async (accessToken: string, force = false) => {
    if (!force && (lastFetchedTokenRef.current === accessToken || inFlightTokenRef.current === accessToken)) {
      return;
    }
    inFlightTokenRef.current = accessToken;
    try {
      const userData = await authApi.getMe(accessToken);
      if (isRestrictedAccount(userData)) {
        await handleRestrictedSession();
        return;
      }
      lastFetchedTokenRef.current = accessToken;
      setUser(userData);
    } catch (error) {
      if (isApiError(error) && error.status === 403) {
        await handleRestrictedSession();
        return;
      }

      console.error('Error fetching user profile:', error);
      setUser(null);
    } finally {
      if (inFlightTokenRef.current === accessToken) {
        inFlightTokenRef.current = null;
      }
    }
  }, [handleRestrictedSession]);

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();

        if (session && mounted) {
          setToken(session.access_token);
          await fetchUserProfile(session.access_token);
        }
      } catch (error) {
        console.error('Error initializing auth session:', error);
        if (mounted) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      if (session) {
        setToken(session.access_token);
        await fetchUserProfile(session.access_token);
      } else {
        lastFetchedTokenRef.current = null;
        inFlightTokenRef.current = null;
        setToken(null);
        setUser(null);
      }
      if (mounted) {
        setIsLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  const login = useCallback((userData: User, authToken: string) => {
    setRestrictedMessage(null);
    setUser(userData);
    setToken(authToken);
  }, []);

  const logout = useCallback(async () => {
    await clearSession();
    setRestrictedMessage(null);
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    if (token) {
      await fetchUserProfile(token, true);
    }
  }, [fetchUserProfile, token]);

  return (
    <AuthContext.Provider value={{ user, token, login, logout, refreshUser, isAuthenticated: !!token, isLoading, restrictedMessage }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
