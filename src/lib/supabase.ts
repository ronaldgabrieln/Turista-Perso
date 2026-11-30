import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, configured } from "./config";

export const supabase = createClient(
  configured ? SUPABASE_URL : "https://placeholder.supabase.co",
  configured ? SUPABASE_ANON_KEY : "placeholder",
  { auth: { persistSession: false } },
);
