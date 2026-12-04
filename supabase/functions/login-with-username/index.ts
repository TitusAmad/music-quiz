import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: object, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });

const invalidCredentials = () =>
  jsonResponse({ error: "Identifiant ou mot de passe incorrect." }, 401);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Méthode non autorisée." }, 405);
  }

  try {
    const { username, password } = await req.json();

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !/^[A-Za-z0-9_]{3,20}$/.test(username) ||
      password.length === 0 ||
      password.length > 128
    ) {
      return invalidCredentials();
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      console.error("Missing server-side Supabase configuration.");
      return jsonResponse({ error: "Erreur serveur." }, 500);
    }

    // Client privilégié : utilisé uniquement côté serveur
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // Résolution du pseudonyme vers l'adresse e-mail
    const { data: email, error: lookupError } = await adminClient.rpc(
      "lookup_email_by_username",
      {
        p_username: username,
      },
    );

    if (lookupError) {
      console.error("Username lookup failed:", lookupError.message);
      return jsonResponse({ error: "Erreur serveur." }, 500);
    }

    if (!email) {
      return invalidCredentials();
    }

    // Client public : authentification réelle du joueur
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session) {
      return invalidCredentials();
    }

    // L'adresse e-mail n'est jamais renvoyée au navigateur.
    return jsonResponse({
      session: data.session,
      user: {
        id: data.user.id,
        username,
      },
    });
  } catch (error) {
    console.error("Username login error:", error);
    return jsonResponse({ error: "Requête invalide." }, 400);
  }
});
