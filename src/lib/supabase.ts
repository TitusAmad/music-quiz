import { createClient } from "@supabase/supabase-js";
import type { Database } from "../features/music/types/database.types";

type SupabaseEnvironment = "local" | "cloud";

const environment = import.meta.env.VITE_SUPABASE_ENV as SupabaseEnvironment;

const configurations = {
  local: {
    url: import.meta.env.VITE_SUPABASE_LOCAL_URL,
    key: import.meta.env.VITE_SUPABASE_LOCAL_KEY,
  },
  cloud: {
    url: import.meta.env.VITE_SUPABASE_CLOUD_URL,
    key: import.meta.env.VITE_SUPABASE_CLOUD_KEY,
  },
};

if (!environment || !(environment in configurations)) {
  throw new Error("Invalid VITE_SUPABASE_ENV. Use 'local' or 'cloud'.");
}

const config = configurations[environment];

if (!config.url || !config.key) {
  throw new Error(
    `Missing Supabase configuration for environment: ${environment}`,
  );
}

export const supabase = createClient<Database>(config.url, config.key);

console.log("Supabase configuration:", {
  environment,
  url: config.url,
  mode: import.meta.env.MODE,
});
