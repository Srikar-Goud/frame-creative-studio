import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { oauthDestination } from "../../project-sync";
import { publishableKey, supabaseUrl } from "../../supabase";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  let success = false;
  if (code && supabaseUrl && publishableKey) {
    try {
      const jar = await cookies();
      const supabase = createServerClient(supabaseUrl, publishableKey, {
        cookies: {
          getAll: () => jar.getAll(),
          setAll: (items) =>
            items.forEach(({ name, value, options }) =>
              jar.set(name, value, options),
            ),
        },
      });
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      success = !error;
    } catch {
      success = false;
    }
  }
  return NextResponse.redirect(oauthDestination(url.origin, success));
}
