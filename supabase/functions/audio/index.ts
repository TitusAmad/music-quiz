import { createClient } from "npm:@supabase/supabase-js@2";

// ==========================================================
// CONFIGURATION
// ==========================================================

const DEEZER_API = "https://api.deezer.com";

const MAX_RETRIES = 4;
const CONCURRENCY = 10;

const RATE_LIMIT_MAX_REQUESTS = 50;
const RATE_LIMIT_WINDOW_MS = 5000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// ==========================================================
// TYPES
// ==========================================================

interface TrackRequest {
  deezer_id: number;
}

interface PreviewResult {
  deezer_id: number;
  preview: string | null;
  error: string | null;
}

interface DeezerTrack {
  id: number;
  preview?: string;
}

interface AudioRequest {
  action?: string;
  tracks?: TrackRequest[];
  startIndex?: number;
  endIndex?: number;
}

// ==========================================================
// HTTP RESPONSE
// ==========================================================

const jsonResponse = (body: object, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });

// ==========================================================
// UTILS
// ==========================================================

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Erreur inconnue.";
}

// ==========================================================
// RATE LIMITER
// ==========================================================

function createRateLimiter(maxRequests: number, windowMs: number) {
  const timestamps: number[] = [];

  return {
    async wait(): Promise<void> {
      while (true) {
        const now = Date.now();

        while (timestamps.length > 0 && now - timestamps[0] >= windowMs) {
          timestamps.shift();
        }

        if (timestamps.length < maxRequests) {
          timestamps.push(Date.now());
          return;
        }

        const delay = Math.max(1, windowMs - (now - timestamps[0]));

        await sleep(delay);
      }
    },
  };
}

const rateLimiter = createRateLimiter(
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
);

// ==========================================================
// DEEZER HTTP CLIENT
// ==========================================================

async function requestDeezer(path: string): Promise<DeezerTrack> {
  const url = `${DEEZER_API}/${path}`;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    await rateLimiter.wait();

    let response: Response;

    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(30000),
      });
    } catch (error) {
      if (attempt === MAX_RETRIES) {
        throw error;
      }

      await sleep(1000 * (attempt + 1));
      continue;
    }

    if (response.status === 429 || response.status >= 500) {
      if (attempt === MAX_RETRIES) {
        throw new Error(`Deezer HTTP ${response.status} : ${path}`);
      }

      const retryAfter = Number(response.headers.get("retry-after"));

      const delay =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : 1000 * (attempt + 1);

      await sleep(delay);
      continue;
    }

    if (!response.ok) {
      throw new Error(`Deezer HTTP ${response.status} : ${path}`);
    }

    const result = await response.json();

    if (result.error) {
      throw new Error(`Erreur Deezer : ${JSON.stringify(result.error)}`);
    }

    return result as DeezerTrack;
  }

  throw new Error(`Échec de la requête : ${path}`);
}

// ==========================================================
// CONCURRENCY
// ==========================================================

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  callback: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (true) {
      const index = nextIndex++;

      if (index >= items.length) return;

      results[index] = await callback(items[index], index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );

  return results;
}

// ==========================================================
// AUDIO SERVICE
// ==========================================================

async function fetchDeezerPreviews(
  tracks: TrackRequest[],
  startIndex = 0,
  endIndex = tracks.length - 1,
): Promise<PreviewResult[]> {
  if (!Array.isArray(tracks)) {
    throw new Error("Les données doivent être un tableau.");
  }

  if (
    !Number.isInteger(startIndex) ||
    !Number.isInteger(endIndex) ||
    startIndex < 0 ||
    endIndex < startIndex ||
    endIndex >= tracks.length
  ) {
    throw new Error("Plage d'index invalide.");
  }

  const selectedTracks = tracks.slice(startIndex, endIndex + 1);

  return await mapWithConcurrency(
    selectedTracks,
    CONCURRENCY,
    async (trackInfo): Promise<PreviewResult> => {
      try {
        if (
          !Number.isSafeInteger(trackInfo.deezer_id) ||
          trackInfo.deezer_id <= 0
        ) {
          throw new Error("deezer_id invalide ou manquant.");
        }

        const track = await requestDeezer(`track/${trackInfo.deezer_id}`);

        return {
          deezer_id: trackInfo.deezer_id,
          preview: track.preview || null,
          error: null,
        };
      } catch (error) {
        return {
          deezer_id: trackInfo.deezer_id,
          preview: null,
          error: getErrorMessage(error),
        };
      }
    },
  );
}

// ==========================================================
// EDGE FUNCTION
// ==========================================================

Deno.serve(async (req: Request) => {
  // CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Méthode non autorisée." }, 405);
  }

  try {
    // ------------------------------------------------------
    // Configuration Supabase
    // ------------------------------------------------------

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !anonKey) {
      console.error("Missing Supabase configuration.");

      return jsonResponse({ error: "Erreur serveur." }, 500);
    }

    // ------------------------------------------------------
    // Vérification JWT
    // ------------------------------------------------------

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

    // ------------------------------------------------------
    // Récupération de la requête
    // ------------------------------------------------------

    const body = (await req.json()) as AudioRequest;

    const action = body.action ?? "getPreviews";

    // ------------------------------------------------------
    // Actions
    // ------------------------------------------------------

    switch (action) {
      case "getPreviews": {
        if (!Array.isArray(body.tracks)) {
          return jsonResponse(
            { error: "Le tableau tracks est obligatoire." },
            400,
          );
        }

        const startIndex = body.startIndex ?? 0;
        const endIndex = body.endIndex ?? body.tracks.length - 1;

        const results = await fetchDeezerPreviews(
          body.tracks,
          startIndex,
          endIndex,
        );

        return jsonResponse({
          results,
        });
      }

      default:
        return jsonResponse({ error: "Action inconnue." }, 400);
    }
  } catch (error) {
    console.error("[AUDIO] Error:", error);

    return jsonResponse({ error: "Erreur serveur." }, 500);
  }
});
