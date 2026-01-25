import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AppRole, Profile } from '@/types/database';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: AppRole[];
  isLoading: boolean;
  isIR: boolean;
  isExecutive: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  
  // Use ref to track initialization and prevent double-fetching
  const isInitializedRef = useRef(false);

  const ensureProfile = async (authUser: User) => {
    const baseProfile = {
      user_id: authUser.id,
      email: authUser.email ?? '',
      full_name:
        (authUser.user_metadata?.full_name as string | undefined) ??
        (authUser.user_metadata?.name as string | undefined) ??
        null,
      avatar_url: (authUser.user_metadata?.avatar_url as string | undefined) ?? null,
    };

    const { error } = await supabase.from('profiles').insert(baseProfile);

    if (error && error.code !== '23505') {
      console.error('Error creating profile:', error);
    }
  };

  const fetchProfileAndRoles = async (authUser: User) => {
    setIsProfileLoading(true);
    try {
      // Fetch profile
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', authUser.id)
        .maybeSingle();

      if (profileError) {
        console.error('Error fetching profile:', profileError);
      } else {
        if (!profileData) {
          await ensureProfile(authUser);

          const { data: createdProfile, error: createdProfileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('user_id', authUser.id)
            .maybeSingle();

          if (createdProfileError) {
            console.error('Error fetching created profile:', createdProfileError);
          }

          setProfile((createdProfile ?? null) as Profile | null);
        } else {
          setProfile(profileData as Profile | null);
        }
      }

      // Fetch roles
      const { data: rolesData, error: rolesError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', authUser.id);

      if (rolesError) {
        console.error('Error fetching roles:', rolesError);
      } else {
        setRoles((rolesData || []).map(r => r.role as AppRole));
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    } finally {
      setIsProfileLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfileAndRoles(user);
    }
  };

  useEffect(() => {
    // Prevent double-initialization
    if (isInitializedRef.current) return;
    isInitializedRef.current = true;

    let isMounted = true;

    const initAuth = async () => {
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        
        if (!isMounted) return;
        
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await fetchProfileAndRoles(currentSession.user);
        }
      } catch (error) {
        console.error('Error initializing auth:', error);
      } finally {
        if (isMounted) {
          setIsAuthLoading(false);
        }
      }
    };

    // Set up auth state listener ONLY for subsequent changes after init
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        if (!isMounted) return;
        
        // Skip INITIAL_SESSION as it's handled by initAuth
        if (event === 'INITIAL_SESSION') return;
        
        // Update session and user state immediately
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          // For SIGNED_IN events (fresh login), await to ensure loading state is accurate
          if (event === 'SIGNED_IN') {
            await fetchProfileAndRoles(currentSession.user);
          } else if (event === 'TOKEN_REFRESHED') {
            // Background refresh, don't block
            fetchProfileAndRoles(currentSession.user);
          }
        } else {
          // Clear profile and roles on sign-out
          setProfile(null);
          setRoles([]);
        }
      }
    );

    // Initialize auth state
    initAuth();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
  };

  const isIR = roles.includes('ir_admin') || roles.includes('ir_member');
  const isExecutive = roles.includes('executive');
  const isAdmin = roles.includes('ir_admin');

  // Combined loading state: auth OR profile loading
  const isLoading = isAuthLoading || isProfileLoading;

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        roles,
        isLoading,
        isIR,
        isExecutive,
        isAdmin,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
