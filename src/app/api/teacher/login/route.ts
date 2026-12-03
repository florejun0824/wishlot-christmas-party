import { NextRequest, NextResponse } from "next/server";
import {
  createTeacherToken,
  getServerSupabase,
  getTeacherSession,
  TEACHER_COOKIE,
} from "@/lib/auth";

export async function GET() {
  const teacher = await getTeacherSession();
  return NextResponse.json({ teacher });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      username?: string;
      password?: string;
    };

    const supabase = getServerSupabase();
    const { data, error } = await supabase.rpc("verify_teacher_login", {
      p_username: (body.username ?? "").trim(),
      p_password: (body.password ?? "").trim(),
    });

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? "Invalid username or password." },
        { status: 401 }
      );
    }

    const teacher = data as {
      id: string;
      username: string;
      display_name: string;
    };

    const token = createTeacherToken(teacher);
    const res = NextResponse.json({ teacher });
    res.cookies.set(TEACHER_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ teacher: null });
  res.cookies.delete(TEACHER_COOKIE);
  return res;
}
