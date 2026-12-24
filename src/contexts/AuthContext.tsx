import type { User } from '@supabase/supabase-js';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import { fetchProfile } from '@/services/api';
import type { AccountType, Profile } from '@/types/types';

const LOCK_KEY = 'mozice_login_attempts';
const MAX_ATTEMPTS = 5;
const LOCK_WINDOW_MS = 15 * 60 * 1000;

interface AttemptRecord {
  count: number;
  firstAt: number;
}

function readAttempts(): AttemptRecord {
  try {
    const raw = localStorage.getItem(LOCK_KEY);
    if (!raw) return { count: 0, firstAt: Date.now() };
    const parsed = JSON.parse(raw) as AttemptRecord;
    if (Date.now() - parsed.firstAt > LOCK_WINDOW_MS) return { count: 0, firstAt: Date.now() };
    return parsed;
  } catch {
    return { count: 0, firstAt: Date.now() };
  }
}

function registerFailure() {
  const current = readAttempts();
  localStorage.setItem(LOCK_KEY, JSON.stringify({ count: current.count + 1, firstAt: current.firstAt }));
}

function clearFailures() {
  localStorage.removeItem(LOCK_KEY);
}

export interface SignUpPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  username: string;
  city: string;
  phone: string;
  accountType: AccountType;
  secretQuestion: string;
  secretAnswer: string;
  secretPhrase: string;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  isPro: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (payload: SignUpPayload) => Promise<{ error: Error | null; needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function hashSecret(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!active) return;
        setUser(session?.user ?? null);
      })
      .catch((error: Error) => {
        console.error('Session restoration failed', error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session?.user) setProfile(null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let active = true;
    fetchProfile(user.id)
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((error: Error) => {
        console.error('Profile load failed', error.message);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    const data = await fetchProfile(user.id);
    setProfile(data);
  }, [user]);

  const signIn = useCallback(async (email: string, password: string) => {
    const attempts = readAttempts();
    if (attempts.count >= MAX_ATTEMPTS) {
      const minutes = Math.ceil((LOCK_WINDOW_MS - (Date.now() - attempts.firstAt)) / 60000);
      return { error: new Error(`Trop de tentatives. Réessayez dans ${minutes} minute(s).`) };
    }
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) {
        registerFailure();
        throw error;
      }
      clearFailures();
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  }, []);

  const signUp = useCallback(async (payload: SignUpPayload) => {
    try {
      const email = payload.email.trim().toLowerCase();
      const { data: existing } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', payload.username.trim().toLowerCase())
        .maybeSingle();
      if (existing) {
        throw new Error("Ce nom d'utilisateur est déjà utilisé.");
      }

      const [answerHash, phraseHash] = await Promise.all([
        hashSecret(payload.secretAnswer),
        hashSecret(payload.secretPhrase),
      ]);

      const { data, error } = await supabase.auth.signUp({
        email,
        password: payload.password,
        options: {
          emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
          data: {
            first_name: payload.firstName,
            last_name: payload.lastName,
            username: payload.username.trim().toLowerCase(),
            city: payload.city,
            account_type: payload.accountType,
          },
        },
      });
      if (error) throw error;

      if (data.user) {
        const { error: profileError } = await supabase
          .from('profiles')
          .update({
            phone: payload.phone,
            secret_question: payload.secretQuestion,
            secret_answer_hash: answerHash,
            secret_phrase_hash: phraseHash,
          })
          .eq('id', data.user.id);
        if (profileError) console.error('Profile completion failed', profileError.message);
      }

      return { error: null, needsConfirmation: !data.session };
    } catch (error) {
      return { error: error as Error, needsConfirmation: false };
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}login`,
      });
      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  }, []);

  const value: AuthContextType = {
    user,
    profile,
    loading,
    isAdmin: profile?.role === 'admin',
    isPro: Boolean(profile?.account_type) || profile?.role === 'admin',
    signIn,
    signUp,
    signOut,
    refreshProfile,
    resetPassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
