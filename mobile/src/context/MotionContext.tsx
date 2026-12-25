import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ReduceMotion,
  ReducedMotionConfig,
  useReducedMotion,
} from "react-native-reanimated";

export type MotionPreference = "system" | "full" | "reduced";

const MOTION_PREF_KEY = "studyos_motion_pref_v1";

interface MotionContextValue {
  preference: MotionPreference;
  isReducedMotion: boolean;
  setPreference: (next: MotionPreference) => Promise<void>;
}

const MotionContext = createContext<MotionContextValue | null>(null);

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const systemReduced = useReducedMotion();
  const [preference, setPreferenceState] = useState<MotionPreference>("system");

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(MOTION_PREF_KEY)
      .then((raw) => {
        if (!active) return;
        if (raw === "system" || raw === "full" || raw === "reduced") {
          setPreferenceState(raw);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback(async (next: MotionPreference) => {
    setPreferenceState(next);
    await AsyncStorage.setItem(MOTION_PREF_KEY, next).catch(() => undefined);
  }, []);

  const isReducedMotion = useMemo(() => {
    if (preference === "reduced") return true;
    if (preference === "full") return false;
    return systemReduced;
  }, [preference, systemReduced]);

  const reduceMode =
    preference === "reduced"
      ? ReduceMotion.Always
      : preference === "full"
        ? ReduceMotion.Never
        : ReduceMotion.System;

  const value = useMemo<MotionContextValue>(
    () => ({ preference, isReducedMotion, setPreference }),
    [preference, isReducedMotion, setPreference],
  );

  return (
    <MotionContext.Provider value={value}>
      <ReducedMotionConfig mode={reduceMode} />
      {children}
    </MotionContext.Provider>
  );
}

export function useMotion() {
  const ctx = useContext(MotionContext);
  if (!ctx) {
    return {
      preference: "system" as MotionPreference,
      isReducedMotion: false,
      setPreference: async () => undefined,
    };
  }
  return ctx;
}
