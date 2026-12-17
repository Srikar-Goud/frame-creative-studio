import { createBrowserClient } from "@supabase/ssr";

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const authConfigured = Boolean(supabaseUrl && publishableKey);

export function browserClient() {
  return supabaseUrl && publishableKey
    ? createBrowserClient(supabaseUrl, publishableKey)
    : null;
}
