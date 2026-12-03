import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

export const ADMIN_COOKIE = "wishlot_admin_session";
export const TEACHER_COOKIE = "wishlot_teacher_session";

export interface TeacherSession {
  id: string;
  username: string;
  display_name: string;
  exp: number;
}

function getSigningSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.ADMIN_PASSCODE ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "wishlot-dev-fallback-secret"
  );
}

export function getAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE || "admin1234";
}

export function getServerSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url || !key) {
    throw new Error("Supabase is not configured.");
  }
  return createClient(url, key);
}

function signPayload(payloadObj: object): string {
  const data = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = createHmac("sha256", getSigningSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken<T extends { exp: number }>(token: string | undefined): T | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;

  const expectedSig = createHmac("sha256", getSigningSecret())
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as T;
    if (!parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createAdminToken(): string {
  return signPayload({
    role: "admin",
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  });
}

export function createTeacherToken(teacher: {
  id: string;
  username: string;
  display_name: string;
}): string {
  return signPayload({
    ...teacher,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  });
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  const verified = verifyToken<{ role: string; exp: number }>(token);
  return verified?.role === "admin";
}

export async function getTeacherSession(): Promise<TeacherSession | null> {
  const store = await cookies();
  const token = store.get(TEACHER_COOKIE)?.value;
  return verifyToken<TeacherSession>(token);
}
