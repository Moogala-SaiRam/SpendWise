import { useState, useEffect, useCallback } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase, missingEnvVars } from '../lib/supabase';

const LAST_ACTIVE_KEY = 'spendwise_last_active_at';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState<boolean>(false);

  const checkInactivityAndRefresh = useCallback(async () => {
    if (!supabase) return true;
    try {
      const rawLastActive = localStorage.getItem(LAST_ACTIVE_KEY);
      const now = Date.now();

      if (rawLastActive) {
        const lastActive = parseInt(rawLastActive, 10);
        if (!isNaN(lastActive) && now - lastActive > THIRTY_DAYS_MS) {
          try {
            await supabase.auth.signOut({ scope: 'local' });
          } catch (err) {
            console.error('Error signing out local expired session:', err);
          }
          localStorage.removeItem(LAST_ACTIVE_KEY);
          setSession(null);
          setUser(null);
          setLoading(false);
          return false;
        }
      }
      localStorage.setItem(LAST_ACTIVE_KEY, now.toString());
      return true;
    } catch (err) {
      console.error('Error checking inactivity:', err);
      return true;
    }
  }, []);

  useEffect(() => {
    if (missingEnvVars.length > 0 || !supabase) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    const initAuth = async () => {
      const hash = window.location.hash;
      const search = window.location.search;
      if (
        (hash && (hash.includes('type=recovery') || hash.includes('access_token'))) ||
        (search && search.includes('type=recovery'))
      ) {
        if (isMounted) setPasswordRecoveryMode(true);
      }

      if (!supabase) return;
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!isMounted) return;

      if (currentSession) {
        const isActiveValid = await checkInactivityAndRefresh();
        if (isActiveValid) {
          setSession(currentSession);
          setUser(currentSession.user ?? null);
        } else {
          setSession(null);
          setUser(null);
        }
      } else {
        setSession(null);
        setUser(null);
      }
      if (isMounted) setLoading(false);
    };

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      if (!isMounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      }

      if (currentSession) {
        const isActiveValid = await checkInactivityAndRefresh();
        if (isActiveValid) {
          setSession(currentSession);
          setUser(currentSession.user ?? null);
        } else {
          setSession(null);
          setUser(null);
        }
      } else {
        setSession(null);
        setUser(null);
        localStorage.removeItem(LAST_ACTIVE_KEY);
      }
      if (isMounted) setLoading(false);
    });

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible' && supabase) {
        const active = await checkInactivityAndRefresh();
        if (!active) {
          window.location.reload();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [checkInactivityAndRefresh]);

  const signUp = async (email: string, pass: string) => {
    if (!supabase) throw new Error('Supabase client not initialized.');
    const { data, error } = await supabase.auth.signUp({
      email,
      password: pass,
    });
    if (error) throw error;
    // Sign out locally immediately so user isn't auto-logged in and dashboard doesn't flash
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (err) {
      console.error('Error signing out locally after sign up:', err);
    }
    return data;
  };

  const signIn = async (email: string, pass: string) => {
    if (!supabase) throw new Error('Supabase client not initialized.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: pass,
    });
    if (error) throw error;
    localStorage.setItem(LAST_ACTIVE_KEY, Date.now().toString());
    return data;
  };

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
    localStorage.removeItem(LAST_ACTIVE_KEY);
    setSession(null);
    setUser(null);
  };

  const resetPasswordForEmail = async (email: string) => {
    if (!supabase) throw new Error('Supabase client not initialized.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (error) throw error;
    
    try {
      const { error: othersError } = await supabase.auth.signOut({ scope: 'others' });
      if (othersError) {
        console.error('Failed to sign out other devices after reset request:', othersError);
      }
    } catch (err) {
      console.error('Exception during signOut scope others:', err);
    }
  };

  const updatePassword = async (newPassword: string) => {
    if (!supabase) throw new Error('Supabase client not initialized.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;

    try {
      const { error: othersError } = await supabase.auth.signOut({ scope: 'others' });
      if (othersError) {
        console.error('Failed to sign out other devices:', othersError);
      }
    } catch (err) {
      console.error('Exception during signOut scope others:', err);
    }

    setPasswordRecoveryMode(false);
  };

  return {
    session,
    user,
    loading,
    passwordRecoveryMode,
    setPasswordRecoveryMode,
    signUp,
    signIn,
    signOut,
    resetPasswordForEmail,
    updatePassword,
  };
}
