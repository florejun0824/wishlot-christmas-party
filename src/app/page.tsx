"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Gift, ArrowRight, GraduationCap } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase";
import { SupabaseSetupBanner } from "@/components/SupabaseSetupBanner";
import { Snowfall } from "@/components/Snowfall";

export default function HomePage() {
  const router = useRouter();
  const [partyCode, setPartyCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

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

  return (
    <main className="ios-wallpaper relative min-h-screen pb-14">
      <Snowfall />

      <div className="relative z-20 mx-auto max-w-md px-5 pt-5 sm:pt-8">
        {/* Top Bar with discreet Teacher Login */}
        <div className="mb-8 flex justify-end">
          <Link
            href="/teacher"
            className="ios-glass-pill inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95"
          >
            <GraduationCap className="h-3.5 w-3.5 text-amber-200" />
            Teacher Login
          </Link>
        </div>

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

        {/* Student-Only Join Party Card */}
        <div className="ios-sheet rounded-[28px] border border-white/70 p-6">
          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-stone-900">
                Join Your Class Party
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Enter the 6-character party code from your teacher.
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
