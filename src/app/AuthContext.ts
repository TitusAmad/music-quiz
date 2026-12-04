import { createContext } from "react";
import type { Session, User } from "@supabase/supabase-js";
import type { Profile } from "../types/profile";

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  profileError: string | null;
  isPasswordRecovery: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);
