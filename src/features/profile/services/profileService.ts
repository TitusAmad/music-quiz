import { supabase } from "../../../lib/supabase";
import type { Profile } from "../../../types/profile";

/**
 * Retrieve the authenticated user's profile.
 */
export async function getMyProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) {
    throw error;
  }

  return data as Profile;
}

/**
 * Update the authenticated user's username.
 */
export async function updateUsername(username: string): Promise<Profile> {
  const normalizedUsername = username.trim();

  if (!/^[A-Za-z0-9_]{3,20}$/.test(normalizedUsername)) {
    throw new Error(
      "Le pseudonyme doit contenir entre 3 et 20 caractères : lettres, chiffres et underscores uniquement.",
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }

  if (!user) {
    throw new Error("Utilisateur non authentifié.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({
      username: normalizedUsername,
    })
    .eq("id", user.id)
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("Ce pseudonyme est déjà utilisé.");
    }

    throw error;
  }

  return data as Profile;
}
