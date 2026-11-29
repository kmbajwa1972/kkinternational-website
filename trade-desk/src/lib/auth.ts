import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type TradeDeskRole = 'owner' | 'staff' | 'customer' | 'denied';

const OWNER_EMAIL = 'kmbajwa1972@gmail.com';

export async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    if (error.name === 'AuthSessionMissingError') return null;
    throw error;
  }
  return data.user;
}

/**
 * Passwordless email sign-in. The email must be confirmed through the
 * Supabase Auth email link before a session is established.
 */
export async function sendSignInLink(email: string, redirectTo = window.location.origin) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Enter a valid email address.');
  }

  const { error } = await supabase.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      emailRedirectTo: redirectTo,
      shouldCreateUser: true,
    },
  });

  if (error) throw error;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export function subscribeToAuthChanges(
  callback: (user: User | null) => void,
) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}

export function getInitialRole(email: string): TradeDeskRole {
  return email.trim().toLowerCase() === OWNER_EMAIL ? 'owner' : 'customer';
}
