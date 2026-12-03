"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Gift,
  Heart,
  Users,
  Share2,
  Check,
  LogOut,
  ArrowLeft,
  Calendar,
  Coins,
  CheckCircle2,
  Clock,
  Trash2,
} from "lucide-react";
import {
  DrawResult,
  getSupabase,
  isSupabaseConfigured,
  PartyState,
} from "@/lib/supabase";
import {
  clearPartySession,
  loadPartySession,
  SavedSession,
  savePartySession,
} from "@/lib/storage";
import { AuthGateCard } from "@/components/AuthGateCard";
import { DrawTab } from "@/components/DrawTab";
import { WishlistBoardTab } from "@/components/WishlistBoardTab";
import { SupabaseSetupBanner } from "@/components/SupabaseSetupBanner";
import { Snowfall } from "@/components/Snowfall";

type ActiveTab = "draw" | "wishlist" | "roster";

export default function PartyRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params?.code ?? "").toUpperCase();

  const [partyState, setPartyState] = useState<PartyState | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [session, setSession] = useState<SavedSession | null>(null);
  const [drawResult, setDrawResult] = useState<DrawResult | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("draw");
  const [copied, setCopied] = useState(false);

  const fetchParty = useCallback(async () => {
    if (!code || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const supabase = getSupabase();
      const { data, error: rpcErr } = await supabase.rpc("get_party_state", {
        p_code: code,
      });
      if (rpcErr) throw new Error(rpcErr.message);

      if (!data) {
        setNotFound(true);
        setPartyState(null);
      } else {
        setNotFound(false);
        setPartyState(data as PartyState);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load party.");
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    if (!code) return;
    const saved = loadPartySession(code);
    setSession(saved);
    fetchParty();
  }, [code, fetchParty]);

  useEffect(() => {
    if (!code || !isSupabaseConfigured || !partyState?.party.id) return;

    const interval = setInterval(() => {
      fetchParty();
    }, 8000);

    const supabase = getSupabase();
    const channel = supabase
      .channel(`wishlist-${partyState.party.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "wishlist_items",
          filter: `party_id=eq.${partyState.party.id}`,
        },
        () => {
          fetchParty();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [code, partyState?.party.id, fetchParty]);

  function handleAuthenticated(newSession: SavedSession) {
    savePartySession(code, newSession);
    setSession(newSession);
    setDrawResult(null);
    fetchParty();
  }

  function handleSignOut() {
    clearPartySession(code);
    setSession(null);
    setDrawResult(null);
  }

  async function handleRemoveParticipant(participantId: string, name: string) {
    let hostPin =
      typeof window !== "undefined"
        ? window.sessionStorage.getItem(`host_pin_${code}`) ?? ""
        : "";
    if (!hostPin && typeof window !== "undefined") {
      hostPin = window.prompt(`Enter Host Passcode to remove ${name}:`) ?? "";
    }
    if (!hostPin.trim()) return;

    try {
      const supabase = getSupabase();
      const { error: rpcErr } = await supabase.rpc("remove_participant", {
        p_code: code,
        p_host_pin: hostPin.trim(),
        p_participant_id: participantId,
      });
      if (rpcErr) throw new Error(rpcErr.message);
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(`host_pin_${code}`, hostPin.trim());
      }
      if (session?.participantId === participantId) {
        handleSignOut();
      }
      await fetchParty();
    } catch (err) {
      if (typeof window !== "undefined") {
        window.alert(
          err instanceof Error ? err.message : "Could not remove participant."
        );
      }
    }
  }

  async function handleShare() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: partyState?.party.name ?? "WishLot Christmas Party",
          text: `Join our WishLot Christmas party! Code: ${code}`,
          url,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="ios-wallpaper min-h-screen px-4 pt-10">
        <div className="mx-auto max-w-md">
          <SupabaseSetupBanner />
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="ios-wallpaper flex min-h-screen items-center justify-center px-4">
        <div className="ios-sheet rounded-[24px] border border-white/70 px-8 py-6 text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-red-200 border-t-red-600" />
          <p className="text-sm font-semibold text-stone-700">
            Opening party room...
          </p>
        </div>
      </main>
    );
  }

  if (notFound || !partyState) {
    return (
      <main className="ios-wallpaper flex min-h-screen items-center justify-center px-4">
        <div className="ios-sheet max-w-sm rounded-[28px] border border-white/70 p-8 text-center">
          <p className="text-3xl">🎄</p>
          <h1 className="mt-3 text-2xl font-bold text-stone-900">
            Party Not Found
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            {error ?? `We couldn't find a party with code "${code}".`}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-[16px] bg-red-600 px-5 py-3 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const { party, participants, wishlist_items } = partyState;

  const statusBadge =
    party.status === "lobby"
      ? { label: "Lobby Open", cls: "bg-amber-300/90 text-amber-950" }
      : party.status === "drawing"
        ? { label: "Draw Open!", cls: "bg-emerald-300/90 text-emerald-950" }
        : { label: "All Drawn 🎉", cls: "bg-white/90 text-red-900" };

  return (
    <div className="ios-wallpaper relative min-h-screen pb-28">
      <Snowfall />

      {/* Translucent iOS Navigation Header */}
      <header className="relative z-20 mx-auto max-w-md px-4 pt-5 text-white">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="ios-glass-pill inline-flex items-center gap-1 rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>

          <button
            type="button"
            onClick={handleShare}
            className="ios-glass-pill inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-amber-200" />
                Link Copied!
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                Code: <span className="font-mono tracking-wider">{party.code}</span>
              </>
            )}
          </button>
        </div>

        <h1 className="mt-4 text-2xl font-bold leading-tight text-white drop-shadow">
          {party.name}
        </h1>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${statusBadge.cls}`}>
            {statusBadge.label}
          </span>
          {party.budget && (
            <span className="ios-glass-pill inline-flex items-center gap-1 rounded-full border border-white/20 px-2.5 py-0.5 text-white">
              <Coins className="h-3 w-3 text-amber-200" /> {party.budget}
            </span>
          )}
          {party.event_date && (
            <span className="ios-glass-pill inline-flex items-center gap-1 rounded-full border border-white/20 px-2.5 py-0.5 text-white">
              <Calendar className="h-3 w-3 text-amber-200" /> {party.event_date}
            </span>
          )}
        </div>

        {session && (
          <div className="ios-glass-pill mt-3 flex items-center justify-between rounded-[16px] border border-white/20 px-3.5 py-2 text-xs">
            <span>
              Signed in as{" "}
              <strong className="text-amber-200">{session.displayName}</strong>
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 font-medium text-white/85 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Switch
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-20 mx-auto max-w-md space-y-4 px-4 pt-4">
        {!session && (
          <AuthGateCard
            partyCode={party.code}
            partyStatus={party.status}
            participants={participants}
            onAuthenticated={handleAuthenticated}
          />
        )}

        {activeTab === "draw" && (
          <DrawTab
            party={party}
            participants={participants}
            wishlistItems={wishlist_items}
            session={session}
            drawResult={drawResult}
            onDrawResult={setDrawResult}
            onRefresh={fetchParty}
          />
        )}

        {activeTab === "wishlist" && (
          <WishlistBoardTab
            partyCode={party.code}
            wishlistItems={wishlist_items}
            session={session}
            drawResult={drawResult}
            onRefresh={fetchParty}
          />
        )}

        {activeTab === "roster" && (
          <div className="ios-sheet rounded-[26px] border border-white/75 p-5">
            <h2 className="text-lg font-bold text-stone-900">
              Class Roster ({participants.length})
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Hosted by {party.host_name}
            </p>
            {participants.length === 0 ? (
              <p className="mt-4 text-sm text-stone-500">
                No one has joined yet. Share code{" "}
                <span className="font-mono font-bold text-stone-800">
                  {party.code}
                </span>{" "}
                with your class!
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-stone-200/70">
                {participants.map((p) => {
                  const wishCount = wishlist_items.filter(
                    (w) => w.participant_id === p.id
                  ).length;
                  return (
                    <li
                      key={p.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-xs font-bold text-red-700 ring-1 ring-red-200/60">
                          {p.display_name.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-semibold text-stone-900">
                            {p.display_name}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {wishCount} {wishCount === 1 ? "wish" : "wishes"} posted
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {p.has_drawn ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/70">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Drawn
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600">
                            <Clock className="h-3.5 w-3.5" />
                            Waiting
                          </span>
                        )}
                        {party.status === "lobby" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveParticipant(p.id, p.display_name)
                            }
                            title="Host: Remove participant"
                            aria-label={`Remove ${p.display_name}`}
                            className="rounded-xl p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </main>

      {/* Floating iOS Glassmorphic Bottom Tab Bar */}
      <nav className="pointer-events-none fixed inset-x-0 bottom-3.5 z-30 px-4">
        <div className="ios-glass-bar pointer-events-auto mx-auto grid max-w-md grid-cols-3 rounded-[26px] border border-white/80 p-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("draw")}
            className={`flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[11px] font-semibold transition-all active:scale-95 ${
              activeTab === "draw"
                ? "bg-red-600 text-white shadow-sm"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Gift className="h-4 w-4" />
            Draw Lots
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("wishlist")}
            className={`flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[11px] font-semibold transition-all active:scale-95 ${
              activeTab === "wishlist"
                ? "bg-red-600 text-white shadow-sm"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Heart className="h-4 w-4" />
            Wishlist ({wishlist_items.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("roster")}
            className={`flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[11px] font-semibold transition-all active:scale-95 ${
              activeTab === "roster"
                ? "bg-red-600 text-white shadow-sm"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Users className="h-4 w-4" />
            Roster ({participants.length})
          </button>
        </div>
      </nav>
    </div>
  );
}
