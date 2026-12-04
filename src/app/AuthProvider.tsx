import { useEffect, useState, type ReactNode } from "react";

import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { AuthContext } from "./AuthContext";

import { getMyProfile } from "../features/profile/services/profileService";
import type { Profile } from "../types/profile";

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);

  const [isPasswordRecovery, setIsPasswordRecovery] = useState(
    () =>
      sessionStorage.getItem("music-quiz-password-recovery") === "true" ||
      isPasswordRecoveryRedirect(),
  );

  useEffect(() => {
    let active = true;
    let profileRequestId = 0;

    async function loadProfile(currentUser: User) {
      const requestId = ++profileRequestId;

      setProfileLoading(true);
      setProfileError(null);

      try {
        const result = await getMyProfile(currentUser.id);

        if (!active || requestId !== profileRequestId) return;

        if (result.id !== currentUser.id) {
          throw new Error(
            "Le profil récupéré ne correspond pas à l'utilisateur.",
          );
        }

        setProfile(result);
        console.log("[PROFILE] Profil chargé :", result);
      } catch (error) {
        if (!active || requestId !== profileRequestId) return;

        console.error("Profile loading error:", error);

        setProfile(null);
        setProfileError(
          error instanceof Error
            ? error.message
            : "Impossible de récupérer le profil.",
        );
      } finally {
        if (active && requestId === profileRequestId) {
          setProfileLoading(false);
        }
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);

      const currentUser = currentSession?.user ?? null;
      setUser(currentUser);

      if (event === "PASSWORD_RECOVERY") {
        sessionStorage.setItem("music-quiz-password-recovery", "true");
        setIsPasswordRecovery(true);
      }

      if (event === "SIGNED_OUT") {
        sessionStorage.removeItem("music-quiz-password-recovery");
        setIsPasswordRecovery(false);
      }

      if (!currentUser) {
        profileRequestId++;
        setProfile(null);
        setProfileLoading(false);
        setProfileError(null);
      } else {
        void loadProfile(currentUser);
      }

      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        profileLoading,
        profileError,
        isPasswordRecovery,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

function isPasswordRecoveryRedirect() {
  const hashParams = new URLSearchParams(window.location.hash.substring(1));

  return hashParams.get("type") === "recovery";
}
