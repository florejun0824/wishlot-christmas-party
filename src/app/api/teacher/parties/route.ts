import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase, getTeacherSession } from "@/lib/auth";

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getServerSupabase();
    const { data, error } = await supabase.rpc("get_teacher_parties", {
      p_teacher_id: teacher.id,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ parties: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load parties." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json(
      { error: "Teacher login required to host a party." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      hostPin?: string;
      budget?: string | null;
      eventDate?: string | null;
      includeHost?: boolean;
    };

    const supabase = getServerSupabase();
    const { data, error } = await supabase.rpc("create_party", {
      p_name: (body.name ?? "").trim(),
      p_host_name: teacher.display_name,
      p_host_pin: (body.hostPin ?? "").trim(),
      p_budget: body.budget?.trim() || null,
      p_event_date: body.eventDate?.trim() || null,
      p_include_host: body.includeHost ?? true,
      p_teacher_id: teacher.id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ party: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create party." },
      { status: 500 }
    );
  }
}
