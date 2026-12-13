import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";

/**
 * Browser client configured specifically for initiating password reset emails
 * with `flowType: "implicit"`.
 *
 * `@supabase/ssr`'s `createBrowserClient` hardcodes `flowType: "pkce"`, which
 * stores a `code_verifier` cookie on the initiating browser only and breaks when
 * the user clicks the email link in Gmail's in-app browser, another device, or
 * incognito mode. Using implicit flow sends recovery tokens in the URL hash to
 * `/reset-password`, allowing verification across any browser or device.
 */
export function createRecoveryImplicitClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local",
    );
  }

  return createSupabaseJsClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      flowType: "implicit",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
