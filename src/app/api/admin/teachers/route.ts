import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase, isAdminAuthenticated } from "@/lib/auth";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getServerSupabase();
    const { data, error } = await supabase.rpc("admin_list_teachers");
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ teachers: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load teachers." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      username?: string;
      displayName?: string;
      password?: string;
    };

    const supabase = getServerSupabase();
    const { data, error } = await supabase.rpc("admin_create_teacher", {
      p_username: (body.username ?? "").trim(),
      p_display_name: (body.displayName ?? "").trim(),
      p_password: (body.password ?? "").trim(),
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ teacher: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create teacher." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Teacher ID required." }, { status: 400 });
    }

    const supabase = getServerSupabase();
    const { error } = await supabase.rpc("admin_delete_teacher", {
      p_teacher_id: id,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete teacher." },
      { status: 500 }
    );
  }
}
