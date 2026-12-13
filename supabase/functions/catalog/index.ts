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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Méthode non autorisée." }, 405);
  }

  try {
    // Configuration Supabase
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      console.error("Missing Supabase configuration.");
      return jsonResponse({ error: "Erreur serveur." }, 500);
    }

    // Vérification du JWT utilisateur
    const authHeader = req.headers.get("Authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Non autorisé." }, 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: {
        headers: {
          Authorization: authHeader,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: "Session invalide." }, 401);
    }

    // Client privilégié : accès BDD côté serveur uniquement
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // Récupération de l'action demandée
    const body = await req.json();
    const action = body.action ?? "metadata";

    switch (action) {
      case "metadata": {
        const { data: metadata, error } = await adminClient.rpc(
          "get_catalog_metadata",
        );

        if (error) {
          console.error("Catalog metadata query failed:", error.message);

          return jsonResponse(
            { error: "Impossible de récupérer les métadonnées du catalogue." },
            500,
          );
        }

        return jsonResponse({
          metadata,
        });
      }

      case "disco": {
        const { data: disco, error } =
          await adminClient.rpc("get_catalog_disco");

        if (error) {
          console.error("Catalog disco query failed:", error.message);

          return jsonResponse(
            { error: "Impossible de récupérer la discographie du catalogue." },
            500,
          );
        }

        return jsonResponse({
          disco,
        });
      }

      case "game_tracks": {
        const { genreIds, yearRange, questionCount } = body;

        const { data: gameTracks, error } = await adminClient.rpc(
          "get_game_tracks",
          {
            p_genre_ids: genreIds,
            p_year_min: yearRange.min,
            p_year_max: yearRange.max,
            p_question_count: questionCount,
          },
        );

        if (error) {
          console.error("[CATALOG] Game tracks query failed:", error.message);

          return jsonResponse(
            { error: "Impossible de récupérer les morceaux de la partie." },
            500,
          );
        }

        return jsonResponse({
          result: gameTracks,
        });
      }

      default:
        return jsonResponse({ error: "Action inconnue." }, 400);
    }
  } catch (error) {
    console.error("Catalog error:", error);
    return jsonResponse({ error: "Erreur serveur." }, 500);
  }
});
