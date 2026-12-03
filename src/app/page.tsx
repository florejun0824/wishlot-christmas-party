"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Gift,
  Sparkles,
  ArrowRight,
  Users,
  Calendar,
  Coins,
  Lock,
  PartyPopper,
} from "lucide-react";
import { getSupabase, isSupabaseConfigured, Party } from "@/lib/supabase";
import { savePartySession } from "@/lib/storage";
import { SupabaseSetupBanner } from "@/components/SupabaseSetupBanner";
import { Snowfall } from "@/components/Snowfall";
import { IosDatePicker } from "@/components/IosDatePicker";

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<"join" | "host">("join");

  const [partyCode, setPartyCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const [partyName, setPartyName] = useState("");
  const [hostName, setHostName] = useState("");
  const [budget, setBudget] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [hostPin, setHostPin] = useState("");
  const [includeHost, setIncludeHost] = useState(true);
  const [creating, setCreating] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);

  function handleJoinSubmit(e: FormEvent) {
    e.preventDefault();
    setJoinError(null);
    const cleaned = partyCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length < 4) {
      setJoinError("Please enter your 6-character party code.");
      return;
    }
    router.push(`/party/${cleaned}`);
  }

  async function handleHostSubmit(e: FormEvent) {
    e.preventDefault();
    setHostError(null);

    if (!isSupabaseConfigured) {
      setHostError("Supabase environment variables are not configured yet.");
      return;
    }

    if (partyName.trim().length < 2) {
      setHostError("Please enter a party name.");
      return;
    }
    if (hostName.trim().length < 2) {
      setHostError("Please enter your name.");
      return;
    }
    if (hostPin.trim().length < 4) {
      setHostError("Please choose a host passcode (at least 4 characters).");
      return;
    }

    setCreating(true);
    try {
      const supabase = getSupabase();
      const { data, error } = await supabase.rpc("create_party", {
        p_name: partyName.trim(),
        p_host_name: hostName.trim(),
        p_host_pin: hostPin.trim(),
        p_budget: budget.trim() || null,
        p_event_date: eventDate.trim() || null,
        p_include_host: includeHost,
      });

      if (error) {
        throw new Error(error.message);
      }

      const created = data as Party & {
        host_participant?: { id: string; display_name: string } | null;
      };
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          `host_pin_${created.code}`,
          hostPin.trim()
        );
      }
      if (created.host_participant) {
        savePartySession(created.code, {
          participantId: created.host_participant.id,
          displayName: created.host_participant.display_name,
          pin: hostPin.trim(),
        });
      }
      router.push(`/party/${created.code}`);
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

      <div className="relative z-20 mx-auto max-w-md px-5 pt-12 sm:pt-16">
        {/* Clean iOS Hero */}
        <div className="mb-8 text-center text-white">
          <div className="ios-glass-pill mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-[20px] border border-white/25 animate-float-slow">
            <Gift className="h-8 w-8 text-amber-200" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white drop-shadow-md sm:text-4xl">
            WishLot
          </h1>
          <p className="mx-auto mt-2 max-w-xs text-sm font-medium text-white/85 drop-shadow">
            Draw lots with zero conflicts, then share your wishes on the class board.
          </p>
        </div>

        {!isSupabaseConfigured && <SupabaseSetupBanner />}

        {/* iOS Translucent Segmented Control */}
        <div className="ios-glass-pill mb-4 grid grid-cols-2 gap-1 rounded-[18px] border border-white/20 p-1">
          <button
            type="button"
            onClick={() => setMode("join")}
            className={`flex items-center justify-center gap-2 rounded-[14px] py-2.5 text-sm font-semibold transition-all active:scale-[0.98] ${
              mode === "join"
                ? "bg-white text-stone-900 shadow-sm"
                : "text-white/85 hover:text-white"
            }`}
          >
            <Users className="h-4 w-4" />
            Join Party
          </button>
          <button
            type="button"
            onClick={() => setMode("host")}
            className={`flex items-center justify-center gap-2 rounded-[14px] py-2.5 text-sm font-semibold transition-all active:scale-[0.98] ${
              mode === "host"
                ? "bg-white text-stone-900 shadow-sm"
                : "text-white/85 hover:text-white"
            }`}
          >
            <PartyPopper className="h-4 w-4" />
            Host Party
          </button>
        </div>

        {/* Main Frosted iOS Sheet */}
        <div className="ios-sheet rounded-[28px] border border-white/70 p-6">
          {mode === "join" ? (
            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-stone-900">
                  Enter Party Code
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Ask your teacher or host for the 6-character code.
                </p>
              </div>

              <div className="rounded-[20px] bg-stone-200/55 p-3 ring-1 ring-stone-300/50">
                <label
                  htmlFor="party-code"
                  className="mb-1.5 block text-center text-[11px] font-semibold uppercase tracking-widest text-stone-500"
                >
                  Party Code
                </label>
                <input
                  id="party-code"
                  type="text"
                  value={partyCode}
                  onChange={(e) =>
                    setPartyCode(e.target.value.toUpperCase().slice(0, 8))
                  }
                  placeholder="XMAS26"
                  autoComplete="off"
                  autoCapitalize="characters"
                  className="w-full rounded-[14px] bg-white px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.28em] text-stone-900 uppercase shadow-xs outline-none transition focus:ring-2 focus:ring-red-600"
                />
              </div>

              {joinError && (
                <p className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {joinError}
                </p>
              )}

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-[16px] bg-red-600 px-5 py-3.5 text-base font-semibold text-white shadow-lg shadow-red-900/20 transition hover:bg-red-700 active:scale-[0.98]"
              >
                Open Party Room
                <ArrowRight className="h-5 w-5" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleHostSubmit} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-stone-900">
                  Create Class Party
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Set up the room, share the code, and join the draw too.
                </p>
              </div>

              <div className="divide-y divide-stone-200/80 overflow-hidden rounded-[18px] bg-stone-100/80 ring-1 ring-stone-200/80">
                <div className="px-4 py-3">
                  <label
                    htmlFor="party-name"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500"
                  >
                    Party / Class Name *
                  </label>
                  <input
                    id="party-name"
                    type="text"
                    required
                    value={partyName}
                    onChange={(e) => setPartyName(e.target.value)}
                    placeholder="Grade 10 St. Nicholas Party"
                    className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                  />
                </div>

                <div className="px-4 py-3">
                  <label
                    htmlFor="host-name"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500"
                  >
                    Your Name (Teacher / Host) *
                  </label>
                  <input
                    id="host-name"
                    type="text"
                    required
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    placeholder="Teacher Alex"
                    className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 divide-x divide-stone-200/80">
                  <div className="px-4 py-3">
                    <label
                      htmlFor="budget"
                      className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500"
                    >
                      <Coins className="h-3 w-3 text-amber-600" />
                      Budget
                    </label>
                    <input
                      id="budget"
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
                  <label
                    htmlFor="host-pin"
                    className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500"
                  >
                    <Lock className="h-3 w-3 text-emerald-700" />
                    Host Passcode *
                  </label>
                  <input
                    id="host-pin"
                    type="password"
                    inputMode="numeric"
                    required
                    value={hostPin}
                    onChange={(e) => setHostPin(e.target.value)}
                    placeholder="4+ digits (to open/reset draw)"
                    className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between px-4 py-3">
                  <div>
                    <span className="block text-sm font-semibold text-stone-900">
                      Include me in the draw
                    </span>
                    <span className="block text-[11px] text-stone-500">
                      Uses your Host Passcode as your personal PIN
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeHost}
                    onChange={(e) => setIncludeHost(e.target.checked)}
                    className="h-5 w-5 accent-emerald-700"
                  />
                </label>
              </div>

              {hostError && (
                <p className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {hostError}
                </p>
              )}

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-[16px] bg-emerald-700 px-5 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-950/25 transition hover:bg-emerald-800 disabled:opacity-60 active:scale-[0.98]"
              >
                <Sparkles className="h-5 w-5 text-amber-300" />
                {creating ? "Creating Party..." : "Create Party Room"}
              </button>
            </form>
          )}
        </div>

        {/* Minimal Frosted Footer Pills */}
        <div className="mt-5 grid grid-cols-3 gap-2 text-center text-white">
          <div className="ios-glass-pill rounded-[18px] border border-white/20 px-2 py-2.5">
            <p className="text-xs font-semibold">1. Join</p>
            <p className="mt-0.5 text-[10px] text-white/75">Name + PIN</p>
          </div>
          <div className="ios-glass-pill rounded-[18px] border border-white/20 px-2 py-2.5">
            <p className="text-xs font-semibold">2. Draw</p>
            <p className="mt-0.5 text-[10px] text-white/75">No conflicts</p>
          </div>
          <div className="ios-glass-pill rounded-[18px] border border-white/20 px-2 py-2.5">
            <p className="text-xs font-semibold">3. Wishes</p>
            <p className="mt-0.5 text-[10px] text-white/75">Live board</p>
          </div>
        </div>
      </div>
    </main>
  );
}
