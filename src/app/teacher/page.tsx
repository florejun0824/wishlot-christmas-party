"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Coins,
  GraduationCap,
  Lock,
  LogOut,
  User,
} from "lucide-react";
import { savePartySession } from "@/lib/storage";
import { Snowfall } from "@/components/Snowfall";
import { IosDatePicker } from "@/components/IosDatePicker";
import { PasswordInput } from "@/components/PasswordInput";

interface TeacherInfo {
  id: string;
  username: string;
  display_name: string;
}

interface HostedParty {
  id: string;
  code: string;
  name: string;
  budget: string | null;
  event_date: string | null;
  status: string;
  participant_count: number;
}

export default function TeacherPortalPage() {
  const router = useRouter();
  const [teacher, setTeacher] = useState<TeacherInfo | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Login form
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Host party form
  const [partyName, setPartyName] = useState("");
  const [budget, setBudget] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [hostPin, setHostPin] = useState("");
  const [includeHost, setIncludeHost] = useState(true);
  const [creating, setCreating] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);

  // Hosted parties
  const [parties, setParties] = useState<HostedParty[]>([]);

  const loadParties = useCallback(async () => {
    try {
      const res = await fetch("/api/teacher/parties");
      if (!res.ok) return;
      const json = (await res.json()) as { parties?: HostedParty[] };
      setParties(json.parties ?? []);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/teacher/login");
        const json = (await res.json()) as { teacher?: TeacherInfo | null };
        if (json.teacher) {
          setTeacher(json.teacher);
          await loadParties();
        }
      } finally {
        setCheckingAuth(false);
      }
    })();
  }, [loadParties]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch("/api/teacher/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = (await res.json()) as {
        teacher?: TeacherInfo;
        error?: string;
      };
      if (!res.ok || !json.teacher) {
        throw new Error(json.error ?? "Invalid login.");
      }
      setTeacher(json.teacher);
      setPassword("");
      await loadParties();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/teacher/login", { method: "DELETE" });
    setTeacher(null);
    setParties([]);
  }

  async function handleCreateParty(e: FormEvent) {
    e.preventDefault();
    setHostError(null);
    if (partyName.trim().length < 2) {
      setHostError("Please enter a party name.");
      return;
    }
    if (hostPin.trim().length < 4) {
      setHostError("Please choose a host passcode (4+ characters).");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/teacher/parties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: partyName.trim(),
          hostPin: hostPin.trim(),
          budget: budget.trim() || null,
          eventDate: eventDate.trim() || null,
          includeHost,
        }),
      });
      const json = (await res.json()) as {
        party?: {
          code: string;
          host_participant?: { id: string; display_name: string } | null;
        };
        error?: string;
      };
      if (!res.ok || !json.party) {
        throw new Error(json.error ?? "Could not create party.");
      }

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          `host_pin_${json.party.code}`,
          hostPin.trim()
        );
      }
      if (json.party.host_participant) {
        savePartySession(json.party.code, {
          participantId: json.party.host_participant.id,
          displayName: json.party.host_participant.display_name,
          pin: hostPin.trim(),
        });
      }
      router.push(`/party/${json.party.code}`);
    } catch (err) {
      setHostError(
        err instanceof Error ? err.message : "Could not create party."
      );
      setCreating(false);
    }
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
            Student Join
          </Link>

          {teacher && (
            <button
              type="button"
              onClick={handleLogout}
              className="ios-glass-pill inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          )}
        </div>

        <div className="mb-6 text-center text-white">
          <div className="ios-glass-pill mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/25">
            <GraduationCap className="h-7 w-7 text-amber-200" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight drop-shadow">
            Teacher Portal
          </h1>
          <p className="mt-1 text-xs text-white/80">
            {teacher
              ? `Signed in as ${teacher.display_name}`
              : "Sign in with your teacher account to host a class party."}
          </p>
        </div>

        {checkingAuth ? (
          <div className="ios-sheet rounded-[28px] border border-white/75 p-8 text-center">
            <div className="mx-auto h-7 w-7 animate-spin rounded-full border-4 border-red-200 border-t-red-600" />
          </div>
        ) : !teacher ? (
          <div className="ios-sheet rounded-[28px] border border-white/75 p-6">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  Teacher Sign In
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Use the username and password provided by your school admin.
                </p>
              </div>

              <div className="divide-y divide-stone-200/80 overflow-hidden rounded-[18px] bg-stone-100/80 ring-1 ring-stone-200/80">
                <div className="px-4 py-3">
                  <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    <User className="h-3 w-3 text-red-600" />
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="teacher.alex"
                    autoComplete="username"
                    className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                  />
                </div>
                <div className="px-4 py-3">
                  <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    <Lock className="h-3 w-3 text-emerald-700" />
                    Password
                  </label>
                  <PasswordInput
                    required
                    value={password}
                    onChange={setPassword}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="mt-0.5 bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400"
                  />
                </div>
              </div>

              {loginError && (
                <p className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full rounded-[16px] bg-red-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-red-900/20 transition hover:bg-red-700 disabled:opacity-60 active:scale-[0.98]"
              >
                {loggingIn ? "Signing in..." : "Sign In"}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Host a Party Card */}
            <div className="ios-sheet rounded-[28px] border border-white/75 p-6">
              <form onSubmit={handleCreateParty} className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-stone-900">
                    Host a Class Party
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Create a room and share the 6-character code with students.
                  </p>
                </div>

                <div className="divide-y divide-stone-200/80 overflow-hidden rounded-[18px] bg-stone-100/80 ring-1 ring-stone-200/80">
                  <div className="px-4 py-3">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      Party / Class Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={partyName}
                      onChange={(e) => setPartyName(e.target.value)}
                      placeholder="Grade 10 St. Nicholas Party"
                      className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 divide-x divide-stone-200/80">
                    <div className="px-4 py-3">
                      <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        <Coins className="h-3 w-3 text-amber-600" />
                        Budget
                      </label>
                      <input
                        type="text"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder="₱300"
                        className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                      />
                    </div>
                    <div className="px-4 py-3">
                      <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        <Calendar className="h-3 w-3 text-red-600" />
                        Date
                      </span>
                      <IosDatePicker value={eventDate} onChange={setEventDate} />
                    </div>
                  </div>

                  <div className="px-4 py-3">
                    <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      <Lock className="h-3 w-3 text-emerald-700" />
                      Host Passcode *
                    </label>
                    <PasswordInput
                      inputMode="numeric"
                      required
                      value={hostPin}
                      onChange={setHostPin}
                      placeholder="4+ digits (to open/reset draw)"
                      className="mt-0.5 bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400"
                    />
                  </div>

                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={includeHost}
                    onClick={() => setIncludeHost((v) => !v)}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition hover:bg-stone-200/40"
                  >
                    <div>
                      <span className="block text-sm font-semibold text-stone-900">
                        Include me in the draw
                      </span>
                      <span className="block text-[11px] text-stone-500">
                        Uses your Host Passcode as your personal PIN
                      </span>
                    </div>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all ${
                        includeHost
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "border-2 border-stone-300 bg-white"
                      }`}
                    >
                      {includeHost && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                  </button>
                </div>

                {hostError && (
                  <p className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {hostError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={creating}
                  className="flex w-full items-center justify-center gap-2 rounded-[16px] bg-gradient-to-b from-emerald-600 to-emerald-700 px-5 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-950/25 transition hover:brightness-105 disabled:opacity-60 active:scale-[0.98]"
                >
                  {creating ? "Creating Party..." : "Create Party Room"}
                  <ArrowRight className="h-5 w-5" />
                </button>
              </form>
            </div>

            {/* Hosted Parties List */}
            {parties.length > 0 && (
              <div className="ios-sheet rounded-[26px] border border-white/75 p-5">
                <h3 className="text-base font-bold text-stone-900">
                  Your Hosted Parties
                </h3>
                <ul className="mt-3 divide-y divide-stone-200/70">
                  {parties.map((p) => (
                    <li key={p.id} className="py-2.5">
                      <Link
                        href={`/party/${p.code}`}
                        className="flex items-center justify-between rounded-xl p-1.5 transition hover:bg-stone-100/70"
                      >
                        <div>
                          <p className="text-sm font-semibold text-stone-900">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            Code:{" "}
                            <span className="font-mono font-bold text-stone-800">
                              {p.code}
                            </span>{" "}
                            · {p.participant_count} joined · {p.status}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-stone-400" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
