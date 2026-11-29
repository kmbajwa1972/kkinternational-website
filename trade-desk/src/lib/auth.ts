import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type TradeDeskUser = User & { name: string };

const OWNER_EMAIL = 'kmbajwa1972@gmail.com';

export async function getCurrentUser(): Promise<TradeDeskUser | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    if (error.name === 'AuthSessionMissingError') return null;
    throw error;
  }
  if (!data.user) return null;
  const name = String(data.user.user_metadata?.full_name || data.user.user_metadata?.name || data.user.email || '');
  return Object.assign({}, data.user, { name });
}

export async function sendSignInLink(email: string, redirectTo = window.location.origin) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Enter a valid email address.');
  }
  const { error } = await supabase.auth.signInWithOtp({
    email: normalizedEmail,
    options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyEmailCode(email: string, token: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.verifyOtp({ email: normalizedEmail, token: token.trim(), type: 'email' });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export const auth = {
  getUser: getCurrentUser,
  signInWithRedirect: sendSignInLink,
  verifyEmailCode,
  signOut,
  onAuthStateChange(callback: (user: TradeDeskUser | null) => void) {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT'].includes(event)) return;
      const user = session?.user;
      const current = user
        ? Object.assign({}, user, { name: String(user.user_metadata?.full_name || user.user_metadata?.name || user.email || '') })
        : null;
      callback(current);
    });
    return () => subscription.unsubscribe();
  },
};

export function getInitialRole(email: string) {
  return email.trim().toLowerCase() === OWNER_EMAIL ? 'owner' : 'customer';
}
