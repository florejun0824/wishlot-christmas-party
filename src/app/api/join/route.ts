import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getClientHash(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const ip =
    forwarded.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown-ip";
  const ua = req.headers.get("user-agent") ?? "unknown-ua";
  const lang = req.headers.get("accept-language") ?? "";

  return createHash("sha256")
    .update(`${ip}|${ua}|${lang}`)
    .digest("hex")
    .slice(0, 32);
}

export async function POST(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Supabase is not configured." },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      code?: string;
      displayName?: string;
      pin?: string;
    };

    const code = (body.code ?? "").trim().toUpperCase();
    const displayName = (body.displayName ?? "").trim();
    const pin = (body.pin ?? "").trim();

    if (!code || displayName.length < 2 || pin.length < 4) {
      return NextResponse.json(
        { error: "Please provide a valid party code, name, and 4+ digit PIN." },
        { status: 400 }
      );
    }

    const clientHash = getClientHash(req);
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data, error } = await supabase.rpc("join_party", {
      p_code: code,
      p_display_name: displayName,
      p_pin: pin,
      p_client_hash: clientHash,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ participant: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not join party.",
      },
      { status: 500 }
    );
  }
}
