export type DataMode = "local" | "supabase";

export function getDataMode(): DataMode {
  return process.env.NEXT_PUBLIC_DATA_MODE?.trim().toLowerCase() === "supabase" ? "supabase" : "local";
}

export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) {
    throw new Error(
      "Supabase mode is enabled, but NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are missing. Add them to .env.local or switch NEXT_PUBLIC_DATA_MODE to local.",
    );
  }

  try {
    new URL(url);
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must be a valid URL.");
  }

  return { url, publishableKey };
}
