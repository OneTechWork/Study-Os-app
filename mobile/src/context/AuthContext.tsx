import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session, User } from "@supabase/supabase-js";
import * as Localization from "expo-localization";
import type { StudentProfile } from "@/types";
import {
  checkIsInstituteAccount,
  fetchStudentProfile,
  syncUserTimeZone,
} from "@/lib/api";
import { isValidTimeZone, resolveSafeTimeZone } from "@/lib/date-utils";
import { clearAllFocusStorage } from "@/lib/focus-storage";
import { cancelAllStudyNotifications } from "@/lib/notifications";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

const ONBOARDING_PREFIX = "studyos_onboarding_done_v1_";

function detectDeviceTimeZone(): string {
  try {
    const cal = Localization.getCalendars?.()?.[0]?.timeZone;
    if (isValidTimeZone(cal)) return cal;
  } catch {
    // Fall back to Intl
  }
  return resolveSafeTimeZone(null);
}

interface AuthContextValue {
  initializing: boolean;
  configured: boolean;
  session: Session | null;
  user: User | null;
  profile: StudentProfile | null;
  isInstituteAccount: boolean;
  onboardingCompleted: boolean;
  deviceTimeZone: string;
  refreshProfile: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [initializing, setInitializing] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [isInstituteAccount, setIsInstituteAccount] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [deviceTimeZone] = useState<string>(() => detectDeviceTimeZone());

  const loadUserContext = useCallback(
    async (nextSession: Session | null) => {
      if (!nextSession?.user) {
        setSession(null);
        setProfile(null);
        setIsInstituteAccount(false);
        setOnboardingCompleted(false);
        return;
      }

      setSession(nextSession);

      try {
        const isInst = await checkIsInstituteAccount(nextSession.user);
        setIsInstituteAccount(isInst);
        if (isInst) {
          setProfile(null);
          setOnboardingCompleted(true);
          return;
        }

        const [loadedProfile, onboardFlag] = await Promise.all([
          fetchStudentProfile(nextSession.user),
          AsyncStorage.getItem(`${ONBOARDING_PREFIX}${nextSession.user.id}`),
        ]);

        setProfile(loadedProfile);
        setOnboardingCompleted(onboardFlag === "true");

        // Sync device IANA timezone to Supabase if missing or drifted
        if (loadedProfile.timezone !== deviceTimeZone) {
          syncUserTimeZone(nextSession.user.id, deviceTimeZone).catch(
            () => undefined,
          );
          setProfile((prev) =>
            prev ? { ...prev, timezone: deviceTimeZone } : prev,
          );
        }
      } catch {
        // Keep session active even if offline; profile can refresh later
      }
    },
    [deviceTimeZone],
  );

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (!isSupabaseConfigured) {
        if (active) setInitializing(false);
        return;
      }

      try {
        const {
          data: { session: initialSession },
        } = await supabase.auth.getSession();
        if (!active) return;
        await loadUserContext(initialSession);
      } catch {
        // Ignore bootstrap errors and show auth screen
      } finally {
        if (active) setInitializing(false);
      }
    }

    bootstrap();

    if (!isSupabaseConfigured) {
      return () => {
        active = false;
      };
    }

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return;
        // Avoid deadlocking inside auth callback by scheduling async work cleanly
        setTimeout(() => {
          if (active) {
            loadUserContext(nextSession).catch(() => undefined);
          }
        }, 0);
      },
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadUserContext]);

  const refreshProfile = useCallback(async () => {
    if (!session?.user || isInstituteAccount) return;
    const loaded = await fetchStudentProfile(session.user);
    setProfile(loaded);
  }, [session?.user, isInstituteAccount]);

  const completeOnboarding = useCallback(async () => {
    if (session?.user) {
      await AsyncStorage.setItem(
        `${ONBOARDING_PREFIX}${session.user.id}`,
        "true",
      );
    }
    setOnboardingCompleted(true);
  }, [session?.user]);

  const signOut = useCallback(async () => {
    await cancelAllStudyNotifications().catch(() => undefined);
    await clearAllFocusStorage().catch(() => undefined);
    if (isSupabaseConfigured) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    setSession(null);
    setProfile(null);
    setIsInstituteAccount(false);
    setOnboardingCompleted(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      initializing,
      configured: isSupabaseConfigured,
      session,
      user: session?.user ?? null,
      profile,
      isInstituteAccount,
      onboardingCompleted,
      deviceTimeZone,
      refreshProfile,
      completeOnboarding,
      signOut,
    }),
    [
      initializing,
      session,
      profile,
      isInstituteAccount,
      onboardingCompleted,
      deviceTimeZone,
      refreshProfile,
      completeOnboarding,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
