import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthUser } from '@kanjihanzi/shared';

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  setAuth: (user: AuthUser | null) => void;
  logout: () => void;
}

/**
 * Session state for the authenticated user (PRD section 15.4).
 * Persisted to localStorage so the avatar menu survives reloads;
 * server rendering always starts as guest (hydrated on the client).
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      setAuth: (user) => set({ user, isAuthenticated: user !== null }),
      logout: () => set({ user: null, isAuthenticated: false }),
    }),
    {
      name: 'kanjihanzi-auth',
    },
  ),
);
