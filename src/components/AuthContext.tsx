import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {Session, User} from '@supabase/supabase-js';
import {loginOneSignal, logoutOneSignal} from '../lib/oneSignal';
import {isSupabaseConfigured, supabase} from '../lib/supabase';
import type {UserProfile, UserProfilePrivate} from '../types/mygee';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  profilePrivate: UserProfilePrivate | null;
  isProfileComplete: boolean;
  authLoading: boolean;
  profileLoading: boolean;
  profileError: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: {children: ReactNode}) {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profilePrivate, setProfilePrivate] = useState<UserProfilePrivate | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const oneSignalUserIdRef = useRef<string | null>(null);

  const loadProfileForUser = useCallback(async (userId: string) => {
    setProfileLoading(true);
    setProfileError(null);

    try {
      const [publicRes, privateRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id,name,avatar_url,consent_shared_at')
          .eq('id', userId)
          .single(),
        supabase
          .from('profile_private')
          .select('whatsapp_number,notify_reminders')
          .eq('user_id', userId)
          .maybeSingle(),
      ]);

      if (publicRes.error) {
        setProfileError(publicRes.error.message || 'Could not load your profile.');
        setProfile(null);
        setProfilePrivate(null);
      } else if (privateRes.error) {
        setProfileError(privateRes.error.message || 'Could not load your profile settings.');
        setProfile(publicRes.data as UserProfile);
        setProfilePrivate(null);
      } else {
        setProfile(publicRes.data as UserProfile);
        setProfilePrivate((privateRes.data as UserProfilePrivate | null) ?? null);
      }
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Unable to load your profile right now.',
      );
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({data}) => {
      if (!active) return;
      setSession(data.session ?? null);
      setAuthLoading(false);
      if (data.session?.user?.id) {
        void loadProfileForUser(data.session.user.id);
      }
    });

    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      setAuthLoading(false);

      if (nextSession?.user?.id) {
        void loadProfileForUser(nextSession.user.id);
      } else {
        setProfile(null);
        setProfilePrivate(null);
        setProfileError(null);
        setProfileLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  useEffect(() => {
    const nextUserId = session?.user?.id ?? null;
    if (nextUserId && oneSignalUserIdRef.current !== nextUserId) {
      oneSignalUserIdRef.current = nextUserId;
      void loginOneSignal(nextUserId);
    } else if (!nextUserId && oneSignalUserIdRef.current !== null) {
      oneSignalUserIdRef.current = null;
      void logoutOneSignal();
    }
  }, [session?.user?.id]);

  const refreshProfile = useCallback(async () => {
    if (session?.user?.id) {
      await loadProfileForUser(session.user.id);
    }
  }, [loadProfileForUser, session?.user?.id]);

  const signOut = useCallback(async () => {
    oneSignalUserIdRef.current = null;
    void logoutOneSignal();
    try {
      const {error} = await supabase.auth.signOut();
      if (error) {
        await supabase.auth.signOut({scope: 'local'});
      }
    } catch {
      try {
        await supabase.auth.signOut({scope: 'local'});
      } catch {
        // Ignore signOut cleanup errors after account deletion
      }
    } finally {
      setSession(null);
      setProfile(null);
      setProfilePrivate(null);
      setProfileError(null);
    }
  }, []);

  const isProfileComplete = Boolean(profile?.consent_shared_at && profilePrivate);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        profilePrivate,
        isProfileComplete,
        authLoading,
        profileLoading,
        profileError,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
