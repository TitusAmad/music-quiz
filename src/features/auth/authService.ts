import { supabase } from "../../lib/supabase";

/**
 * Register a new user with email, password and username.
 */
export async function signUp(
  email: string,
  password: string,
  username: string,
) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        username: username.trim(),
      },
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Sign in with email or username.
 */

/**
 * Sign in with email or username.
 */

export async function signIn(identifier: string, password: string) {
  const trimmedIdentifier = identifier.trim();

  // Connexion avec email
  if (trimmedIdentifier.includes("@")) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmedIdentifier,
      password,
    });

    if (error) {
      throw new Error("Identifiant ou mot de passe incorrect.");
    }

    return data;
  }

  // Connexion avec username
  const { data, error } = await supabase.functions.invoke(
    "login-with-username",
    {
      body: {
        username: trimmedIdentifier,
        password,
      },
    },
  );

  if (error || !data?.session) {
    console.error("[AUTH] Username login error:", error);
    throw new Error("Identifiant ou mot de passe incorrect.");
  }

  // Installation de la session
  const { data: sessionData, error: sessionError } =
    await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });

  if (sessionError || !sessionData.session) {
    console.error("[AUTH] Session error:", sessionError);
    throw new Error("Impossible de démarrer votre session.");
  }

  /**
  console.log(sessionData.session.access_token);
  console.log(sessionData.session.refresh_token);
  */

  return sessionData;
}

/**
 * Sign out the current user.
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}

/**
 * Send a password reset email.
 */
export async function resetPassword(email: string) {
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Update the password of the authenticated user.
 */
export async function updatePassword(password: string) {
  const { data, error } = await supabase.auth.updateUser({
    password,
  });

  if (error) {
    throw error;
  }

  return data;
}
