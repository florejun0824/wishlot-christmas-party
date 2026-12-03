"use client";

import { FormEvent, useState } from "react";
import { UserPlus, LogIn, Lock, User } from "lucide-react";
import { getSupabase, Participant, PartyStatus } from "@/lib/supabase";
import { SavedSession } from "@/lib/storage";

interface AuthGateCardProps {
  partyCode: string;
  partyStatus: PartyStatus;
  participants: Participant[];
  onAuthenticated: (session: SavedSession) => void;
}

export function AuthGateCard({
  partyCode,
  partyStatus,
  participants,
  onAuthenticated,
}: AuthGateCardProps) {
  const [tab, setTab] = useState<"join" | "signin">(
    partyStatus === "lobby" ? "join" : "signin"
  );
  const [displayName, setDisplayName] = useState("");
  const [selectedParticipantId, setSelectedParticipantId] = useState(
    participants[0]?.id ?? ""
  );
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: partyCode,
          displayName: displayName.trim(),
          pin: pin.trim(),
        }),
      });
      const json = (await res.json()) as {
        participant?: { id: string; display_name: string };
        error?: string;
      };
      if (!res.ok || !json.participant) {
        throw new Error(json.error ?? "Could not join party.");
      }

      onAuthenticated({
        participantId: json.participant.id,
        displayName: json.participant.display_name,
        pin: pin.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join party.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const targetId = selectedParticipantId || participants[0]?.id;
    if (!targetId) {
      setError("No participants have joined this party yet.");
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabase();
      const { data, error: rpcErr } = await supabase.rpc("verify_participant", {
        p_code: partyCode,
        p_participant_id: targetId,
        p_pin: pin.trim(),
      });
      if (rpcErr) throw new Error(rpcErr.message);

      const p = data as { id: string; display_name: string };
      onAuthenticated({
        participantId: p.id,
        displayName: p.display_name,
        pin: pin.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Incorrect PIN.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ios-sheet rounded-[26px] border border-white/75 p-5">
      {/* iOS Segmented Switcher */}
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-[16px] bg-stone-200/70 p-1">
        <button
          type="button"
          onClick={() => {
            setTab("join");
            setError(null);
          }}
          disabled={partyStatus !== "lobby"}
          className={`flex items-center justify-center gap-1.5 rounded-[12px] py-2 text-xs font-semibold transition-all active:scale-[0.98] ${
            tab === "join"
              ? "bg-white text-red-800 shadow-xs"
              : "text-stone-600 disabled:opacity-40"
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" />
          I&apos;m New (Join)
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("signin");
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-[12px] py-2 text-xs font-semibold transition-all active:scale-[0.98] ${
            tab === "signin"
              ? "bg-white text-red-800 shadow-xs"
              : "text-stone-600"
          }`}
        >
          <LogIn className="h-3.5 w-3.5" />
          Already Joined
        </button>
      </div>

      {tab === "join" && partyStatus === "lobby" ? (
        <form onSubmit={handleJoin} className="space-y-3">
          <p className="text-xs text-stone-500">
            Enter your name and a personal 4+ digit PIN so only you can draw your lot and edit your wishes.
          </p>
          <div className="divide-y divide-stone-200/80 overflow-hidden rounded-[18px] bg-stone-100/75 ring-1 ring-stone-200/80">
            <div className="px-3.5 py-2.5">
              <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                <User className="h-3 w-3 text-red-700" />
                Your Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Maria Santos"
                className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
              />
            </div>
            <div className="px-3.5 py-2.5">
              <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                <Lock className="h-3 w-3 text-emerald-700" />
                Personal PIN (4+ digits)
              </label>
              <input
                type="password"
                inputMode="numeric"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="e.g. 1234"
                className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
              />
            </div>
          </div>
          {error && (
            <p className="rounded-2xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700 ring-1 ring-red-200/70">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-[16px] bg-gradient-to-b from-red-600 to-red-700 py-3 text-sm font-semibold text-white shadow-md shadow-red-800/20 transition hover:brightness-105 disabled:opacity-60 active:scale-[0.98]"
          >
            {loading ? "Joining..." : "Join Christmas Party"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleSignIn} className="space-y-3">
          <p className="text-xs text-stone-500">
            Select your name and enter your personal PIN to draw your lot or manage your wishlist.
          </p>
          <div className="divide-y divide-stone-200/80 overflow-hidden rounded-[18px] bg-stone-100/75 ring-1 ring-stone-200/80">
            <div className="px-3.5 py-2.5">
              <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                <User className="h-3 w-3 text-red-700" />
                Select Your Name
              </label>
              <select
                value={selectedParticipantId || participants[0]?.id || ""}
                onChange={(e) => setSelectedParticipantId(e.target.value)}
                className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 outline-none"
              >
                {participants.length === 0 ? (
                  <option value="">No participants yet</option>
                ) : (
                  participants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="px-3.5 py-2.5">
              <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                <Lock className="h-3 w-3 text-emerald-700" />
                Your PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter your PIN"
                className="mt-0.5 w-full bg-transparent text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
              />
            </div>
          </div>
          {error && (
            <p className="rounded-2xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700 ring-1 ring-red-200/70">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading || participants.length === 0}
            className="w-full rounded-[16px] bg-gradient-to-b from-emerald-700 to-emerald-800 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:brightness-105 disabled:opacity-60 active:scale-[0.98]"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      )}
    </div>
  );
}
