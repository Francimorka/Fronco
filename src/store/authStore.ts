import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import type { AuthState, User, UserSettings } from '../types';

function supabaseUserToUser(sbUser: { id: string; email?: string; user_metadata?: Record<string, string> }): User {
  const savedSettings = (() => {
    try { return JSON.parse(localStorage.getItem(`settings_${sbUser.id}`) ?? '{}'); } catch { return {}; }
  })();
  return {
    id: sbUser.id,
    email: sbUser.email ?? '',
    name: sbUser.user_metadata?.name ?? sbUser.email ?? '',
    passwordHash: '',
    createdAt: new Date().toISOString(),
    settings: {
      baseCurrency: 'CZK',
      darkMode: false,
      ...savedSettings,
    },
  };
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  isAuthenticated: false,

  // Call once on app start to restore existing session
  initialize: async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      set({ user: supabaseUserToUser(session.user), isAuthenticated: true });
    }
    supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        set({ user: supabaseUserToUser(session.user), isAuthenticated: true });
      } else {
        set({ user: null, isAuthenticated: false });
      }
    });
  },

  login: async (email: string, password: string): Promise<boolean> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) return false;
    set({ user: supabaseUserToUser(data.user), isAuthenticated: true });
    return true;
  },

  register: async (email: string, name: string, password: string): Promise<boolean> => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } },
    });
    return !error;
  },

  logout: async () => {
    await supabase.auth.signOut();
    set({ user: null, isAuthenticated: false });
  },

  updateSettings: (settings: Partial<UserSettings>) => {
    const { user } = get();
    if (!user) return;
    const updatedSettings = { ...user.settings, ...settings };
    localStorage.setItem(`settings_${user.id}`, JSON.stringify(updatedSettings));
    set({ user: { ...user, settings: updatedSettings } });
  },
}));
