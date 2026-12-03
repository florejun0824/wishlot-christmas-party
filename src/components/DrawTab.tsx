"use client";

import { FormEvent, useState } from "react";
import confetti from "canvas-confetti";
import {
  Gift,
  Shuffle,
  Eye,
  EyeOff,
  Lock,
  RotateCcw,
  CheckCircle2,
  Clock,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { PasswordInput } from "@/components/PasswordInput";
import {
  DrawResult,
  getSupabase,
  Participant,
  Party,
  WishlistItem,
} from "@/lib/supabase";
import { SavedSession } from "@/lib/storage";

interface DrawTabProps {
  party: Party;
  participants: Participant[];
  wishlistItems: WishlistItem[];
  session: SavedSession | null;
  drawResult: DrawResult | null;
  onDrawResult: (result: DrawResult | null) => void;
  onRefresh: () => Promise<void>;
}

export function DrawTab({
  party,
  participants,
  wishlistItems,
  session,
  drawResult,
  onDrawResult,
  onRefresh,
}: DrawTabProps) {
  const [drawing, setDrawing] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [hideSecret, setHideSecret] = useState(false);

  const [showHostPanel, setShowHostPanel] = useState(party.status === "lobby");
  const [hostPin, setHostPin] = useState(() => {
    if (typeof window === "undefined") return "";
    return window.sessionStorage.getItem(`host_pin_${party.code}`) ?? "";
  });
  const [hostLoading, setHostLoading] = useState(false);
  const [hostMessage, setHostMessage] = useState<string | null>(null);
  const [hostError, setHostError] = useState<string | null>(null);

  const currentParticipant = session
    ? participants.find((p) => p.id === session.participantId) ?? null
    : null;

  const drawnCount = participants.filter((p) => p.has_drawn).length;
  const recipientWishes = drawResult
    ? wishlistItems.filter((w) => w.participant_id === drawResult.receiver.id)
    : [];

  async function handleDrawLot() {
    if (!session) return;
    setDrawError(null);
    setDrawing(true);
    try {
      const isFirstDraw = !currentParticipant?.has_drawn;
      const supabase = getSupabase();

      const rpcPromise = supabase.rpc("draw_my_lot", {
        p_code: party.code,
        p_participant_id: session.participantId,
        p_pin: session.pin,
      });

      // Add a short, suspenseful unwrap beat on first draw
      if (isFirstDraw) {
        await new Promise((r) => setTimeout(r, 1100));
      }

      const { data, error } = await rpcPromise;
      if (error) throw new Error(error.message);

      const res = data as DrawResult;
      onDrawResult(res);
      setHideSecret(false);

      if (!res.already_drawn) {
        confetti({
          particleCount: 65,
          angle: 60,
          spread: 60,
          origin: { x: 0.15, y: 0.65 },
          colors: ["#b91c1c", "#15803d", "#f59e0b", "#fef08a"],
        });
        confetti({
          particleCount: 65,
          angle: 120,
          spread: 60,
          origin: { x: 0.85, y: 0.65 },
          colors: ["#b91c1c", "#15803d", "#f59e0b", "#fef08a"],
        });
      }
      await onRefresh();
    } catch (err) {
      setDrawError(err instanceof Error ? err.message : "Could not draw lot.");
    } finally {
      setDrawing(false);
    }
  }

  async function handleStartDraw(e: FormEvent) {
    e.preventDefault();
    setHostError(null);
    setHostMessage(null);
    setHostLoading(true);
    try {
      const supabase = getSupabase();
      const { error } = await supabase.rpc("start_party_draw", {
        p_code: party.code,
        p_host_pin: hostPin.trim(),
      });
      if (error) throw new Error(error.message);
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(`host_pin_${party.code}`, hostPin.trim());
      }
      setHostMessage("Draw box is now open! Everyone can tap to draw their lot.");
      await onRefresh();
    } catch (err) {
      setHostError(err instanceof Error ? err.message : "Could not start draw.");
    } finally {
      setHostLoading(false);
    }
  }

  async function handleResetDraw() {
    setHostError(null);
    setHostMessage(null);
    setHostLoading(true);
    try {
      const supabase = getSupabase();
      const { error } = await supabase.rpc("reset_party_draw", {
        p_code: party.code,
        p_host_pin: hostPin.trim(),
      });
      if (error) throw new Error(error.message);
      onDrawResult(null);
      setHostMessage("Party reset to lobby. New participants can join now.");
      await onRefresh();
    } catch (err) {
      setHostError(err instanceof Error ? err.message : "Could not reset draw.");
    } finally {
      setHostLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Lobby Waiting Card */}
      {party.status === "lobby" && (
        <div className="ios-sheet rounded-[26px] border border-white/75 p-5 text-center">
          <div className="mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-red-50 to-amber-50 text-red-700 ring-1 ring-red-200/70">
            <Clock className="h-7 w-7" />
          </div>
          <h2 className="font-display text-xl font-bold text-stone-900">
            Waiting for Everyone to Join
          </h2>
          <p className="mt-1.5 text-sm text-stone-500">
            {participants.length} {participants.length === 1 ? "person has" : "people have"} joined so far. Once everyone is in, {party.host_name} will open the draw box!
          </p>
        </div>
      )}

      {/* Holiday Gift Box / Reveal Card */}
      {party.status !== "lobby" && session && (
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#991b1b] via-[#7f1d1d] to-[#450a0a] p-6 text-white shadow-[0_18px_40px_-12px_rgba(127,29,29,0.55)] ring-1 ring-amber-200/25">
          {/* Subtle gold ribbon glow */}
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-amber-300/15 blur-2xl" />

          {!drawResult ? (
            <div className="relative text-center">
              <div
                className={`mx-auto mb-3 inline-flex h-16 w-16 items-center justify-center rounded-[20px] bg-white/15 ring-1 ring-amber-200/35 backdrop-blur-md ${
                  drawing ? "animate-wiggle-gift" : "animate-float-slow"
                }`}
              >
                <Gift className="h-8 w-8 text-amber-200" />
              </div>
              <h2 className="font-display text-2xl font-bold">
                {drawing
                  ? "Unwrapping Your Lot..."
                  : currentParticipant?.has_drawn
                    ? "View Your Gift Match"
                    : "Your Lot Is Ready!"}
              </h2>
              <p className="mt-1.5 text-sm text-red-100/90">
                {drawing
                  ? "Checking Santa's list twice ✨"
                  : currentParticipant?.has_drawn
                    ? "Tap below to privately reveal your assigned match again."
                    : "Make sure nobody is peeking at your screen, then tap to draw!"}
              </p>

              {drawError && (
                <p className="mt-3 rounded-2xl bg-black/30 px-3 py-2 text-xs text-amber-200">
                  {drawError}
                </p>
              )}

              <button
                type="button"
                onClick={handleDrawLot}
                disabled={drawing}
                className="shimmer-btn mt-5 inline-flex w-full items-center justify-center gap-2 rounded-[18px] bg-gradient-to-b from-amber-200 to-amber-300 px-5 py-3.5 text-base font-bold text-red-950 shadow-lg shadow-black/20 transition hover:brightness-105 disabled:opacity-60 active:scale-[0.98]"
              >
                <Gift className="h-5 w-5" />
                {drawing
                  ? "Unwrapping..."
                  : currentParticipant?.has_drawn
                    ? "Reveal My Match"
                    : "Tap to Draw My Lot!"}
              </button>
            </div>
          ) : (
            <div className="animate-pop-in relative">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-amber-200 ring-1 ring-white/15 backdrop-blur-md">
                  <Gift className="h-3.5 w-3.5" />
                  Your Gift Match
                </span>
                <button
                  type="button"
                  onClick={() => setHideSecret((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white ring-1 ring-white/15 backdrop-blur-md transition hover:bg-white/25 active:scale-95"
                >
                  {hideSecret ? (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Show
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Hide
                    </>
                  )}
                </button>
              </div>

              <div className="mt-4 rounded-[22px] bg-white/10 p-5 text-center ring-1 ring-amber-200/25 backdrop-blur-md">
                {hideSecret ? (
                  <p className="py-2 text-sm font-medium text-red-100">
                    Hidden from shoulder-surfers 👀 Tap &ldquo;Show&rdquo; to peek.
                  </p>
                ) : (
                  <>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-200/80">
                      You are gifting to
                    </p>
                    <p className="mt-1.5 font-display text-3xl font-bold text-amber-200 drop-shadow-sm">
                      {drawResult.receiver.display_name}
                    </p>
                  </>
                )}
              </div>

              {!hideSecret && (
                <div className="mt-4 rounded-[22px] bg-white/95 p-4 text-stone-900 shadow-inner">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    {drawResult.receiver.display_name}&apos;s Wishlist ({recipientWishes.length})
                  </p>
                  {recipientWishes.length === 0 ? (
                    <p className="mt-2 text-xs text-stone-500">
                      They haven&apos;t posted any wishes on the board yet. Check back soon!
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {recipientWishes.map((w) => (
                        <li
                          key={w.id}
                          className="rounded-2xl border border-stone-200/80 bg-stone-50/90 p-3 text-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-stone-900">
                              {w.title}
                            </span>
                            {w.price_estimate && (
                              <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                {w.price_estimate}
                              </span>
                            )}
                          </div>
                          {w.notes && (
                            <p className="mt-0.5 text-xs text-stone-600">{w.notes}</p>
                          )}
                          {w.link && (
                            <a
                              href={w.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                            >
                              View link <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* iOS Grouped Draw Progress Card */}
      <div className="ios-sheet rounded-[26px] border border-white/75 p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-stone-900">
            Draw Progress
          </h3>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900">
            {drawnCount} / {participants.length} drawn
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {participants.map((p) => (
            <span
              key={p.id}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                p.has_drawn
                  ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200"
                  : "bg-stone-100 text-stone-700 ring-1 ring-stone-200/60"
              }`}
            >
              {p.has_drawn ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Clock className="h-3.5 w-3.5 text-stone-400" />
              )}
              {p.display_name}
            </span>
          ))}
        </div>
      </div>

      {/* Teacher / Host Controls */}
      <div className="ios-sheet rounded-[26px] border border-white/75 p-5">
        <button
          type="button"
          onClick={() => setShowHostPanel((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-red-50 text-red-700">
              <Lock className="h-3.5 w-3.5" />
            </span>
            Teacher / Host Controls
          </span>
          {showHostPanel ? (
            <ChevronUp className="h-4 w-4 text-stone-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-stone-400" />
          )}
        </button>

        {showHostPanel && (
          <div className="mt-4 space-y-3 border-t border-stone-200/70 pt-4">
            <p className="text-xs text-stone-500">
              Only the host ({party.host_name}) can open or reset the draw box. Every person is guaranteed 1 unique match with zero conflicts or duplicates.
            </p>
            <form onSubmit={handleStartDraw} className="space-y-3">
              <div className="rounded-[14px] border border-stone-200/80 bg-stone-100/80 px-3.5 py-2.5 focus-within:border-red-600 focus-within:bg-white focus-within:ring-4 focus-within:ring-red-100">
                <PasswordInput
                  inputMode="numeric"
                  required
                  value={hostPin}
                  onChange={setHostPin}
                  placeholder="Enter Host Passcode"
                  className="bg-transparent text-sm"
                />
              </div>
              {hostError && (
                <p className="rounded-2xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {hostError}
                </p>
              )}
              {hostMessage && (
                <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  {hostMessage}
                </p>
              )}
              <div className="flex gap-2">
                {party.status === "lobby" ? (
                  <button
                    type="submit"
                    disabled={hostLoading || participants.length < 2}
                    className="flex flex-1 items-center justify-center gap-2 rounded-[16px] bg-gradient-to-b from-emerald-600 to-emerald-700 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:brightness-105 disabled:opacity-50 active:scale-[0.98]"
                  >
                    <Shuffle className="h-4 w-4 text-amber-200" />
                    {hostLoading ? "Shuffling..." : "Open Draw Box"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleResetDraw}
                    disabled={hostLoading}
                    className="flex flex-1 items-center justify-center gap-2 rounded-[16px] border border-red-200 bg-red-50 py-3 text-sm font-semibold text-red-800 transition hover:bg-red-100 disabled:opacity-50 active:scale-[0.98]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {hostLoading ? "Resetting..." : "Reset Draw to Lobby"}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
