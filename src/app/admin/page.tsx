"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Lock,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { Snowfall } from "@/components/Snowfall";

interface TeacherAccount {
  id: string;
  username: string;
  display_name: string;
  created_at: string;
}

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  const [passcode, setPasscode] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [teachers, setTeachers] = useState<TeacherAccount[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const loadTeachers = useCallback(async () => {
    const res = await fetch("/api/admin/teachers");
    if (!res.ok) return;
    const json = (await res.json()) as { teachers?: TeacherAccount[] };
    setTeachers(json.teachers ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/login");
        const json = (await res.json()) as { authenticated?: boolean };
        if (json.authenticated) {
          setAuthenticated(true);
          await loadTeachers();
        }
      } finally {
        setChecking(false);
      }
    })();
  }, [loadTeachers]);

  async function handleAdminLogin(e: FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const json = (await res.json()) as {
        authenticated?: boolean;
        error?: string;
      };
      if (!res.ok || !json.authenticated) {
        throw new Error(json.error ?? "Invalid admin passcode.");
      }
      setAuthenticated(true);
      setPasscode("");
      await loadTeachers();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/login", { method: "DELETE" });
    setAuthenticated(false);
    setTeachers([]);
  }

  async function handleCreateTeacher(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);
    setCreating(true);
    try {
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          username: username.trim(),
          password: password.trim(),
        }),
      });
      const json = (await res.json()) as {
        teacher?: TeacherAccount;
        error?: string;
      };
      if (!res.ok || !json.teacher) {
        throw new Error(json.error ?? "Could not create teacher.");
      }
      setCreateSuccess(
        `Created account for ${json.teacher.display_name} (@${json.teacher.username}).`
      );
      setDisplayName("");
      setUsername("");
      setPassword("");
      await loadTeachers();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Could not create teacher."
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteTeacher(id: string) {
    await fetch(`/api/admin/teachers?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadTeachers();
  }

  return (
    <main className="ios-wallpaper relative min-h-screen pb-14">
      <Snowfall />

      <div className="relative z-20 mx-auto max-w-md px-5 pt-6">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="ios-glass-pill inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>

          {authenticated && (
            <button
              type="button"
              onClick={handleLogout}
              className="ios-glass-pill inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock Admin
            </button>
          )}
        </div>

        <div className="mb-6 text-center text-white">
          <div className="ios-glass-pill mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/25">
            <ShieldCheck className="h-7 w-7 text-amber-200" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight drop-shadow">
            Admin Portal
          </h1>
          <p className="mt-1 text-xs text-white/80">
            Create and manage teacher accounts for hosting parties.
          </p>
        </div>

        {checking ? (
          <div className="ios-sheet rounded-[28px] border border-white/75 p-8 text-center">
            <div className="mx-auto h-7 w-7 animate-spin rounded-full border-4 border-red-200 border-t-red-600" />
          </div>
        ) : !authenticated ? (
          <div className="ios-sheet rounded-[28px] border border-white/75 p-6">
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  Admin Passcode
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Enter the server <code className="rounded bg-stone-100 px-1">ADMIN_PASSCODE</code> to manage teacher accounts.
                </p>
              </div>

              <div className="rounded-[18px] bg-stone-100/80 px-4 py-3 ring-1 ring-stone-200/80">
                <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <Lock className="h-3 w-3 text-red-600" />
                  Passcode
                </label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter admin passcode"
                  className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                />
              </div>

              {loginError && (
                <p className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full rounded-[16px] bg-stone-900 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-stone-800 disabled:opacity-60 active:scale-[0.98]"
              >
                {loggingIn ? "Verifying..." : "Unlock Admin"}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Create Teacher Form */}
            <div className="ios-sheet rounded-[28px] border border-white/75 p-6">
              <form onSubmit={handleCreateTeacher} className="space-y-4">
                <h2 className="text-lg font-bold text-stone-900">
                  Create Teacher Account
                </h2>

                <div className="divide-y divide-stone-200/80 overflow-hidden rounded-[18px] bg-stone-100/80 ring-1 ring-stone-200/80">
                  <div className="px-4 py-3">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      Teacher Display Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Ms. Maria Santos"
                      className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                    />
                  </div>
                  <div className="px-4 py-3">
                    <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      <User className="h-3 w-3 text-red-600" />
                      Username *
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="ms.santos"
                      className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                    />
                  </div>
                  <div className="px-4 py-3">
                    <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      <Lock className="h-3 w-3 text-emerald-700" />
                      Password (6+ chars) *
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                    />
                  </div>
                </div>

                {createError && (
                  <p className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {createError}
                  </p>
                )}
                {createSuccess && (
                  <p className="rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    {createSuccess}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={creating}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[16px] bg-emerald-700 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/20 transition hover:bg-emerald-800 disabled:opacity-60 active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" />
                  {creating ? "Creating..." : "Create Teacher Account"}
                </button>
              </form>
            </div>

            {/* Existing Teachers */}
            <div className="ios-sheet rounded-[26px] border border-white/75 p-5">
              <h3 className="text-base font-bold text-stone-900">
                Teacher Accounts ({teachers.length})
              </h3>
              {teachers.length === 0 ? (
                <p className="mt-2 text-xs text-stone-500">
                  No teacher accounts created yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-stone-200/70">
                  {teachers.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-stone-900">
                          {t.display_name}
                        </p>
                        <p className="text-xs text-stone-500">@{t.username}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTeacher(t.id)}
                        aria-label={`Delete ${t.display_name}`}
                        className="rounded-xl p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
