"use client";

import { FormEvent, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import {
  Heart,
  Plus,
  Search,
  Trash2,
  ExternalLink,
  Sparkles,
  Wand2,
} from "lucide-react";

const SURPRISE_IDEAS = [
  { title: "Insulated stainless tumbler", notes: "Sage green or matte black" },
  { title: "Cozy fleece throw blanket", notes: "Cream, maroon, or plaid" },
  { title: "Scented soy candle", notes: "Vanilla, pine, or cinnamon" },
  { title: "Pastel highlighter & gel pen set", notes: "Great for school notes!" },
  { title: "Artisan chocolate & cookies box", notes: "Dark or milk chocolate" },
  { title: "Cute ceramic mug + hot cocoa", notes: "Holiday or minimalist design" },
  { title: "Mini desk organizer / phone stand", notes: "Neutral or wood finish" },
];

const HOLIDAY_TOASTS = [
  "✨ Wish pinned! Santa's elves took notes.",
  "🎄 Added to the board! Your match will love this hint.",
  "🎁 Pinned! Holiday magic is in the air.",
];
import { DrawResult, getSupabase, WishlistItem } from "@/lib/supabase";
import { SavedSession } from "@/lib/storage";

interface WishlistBoardTabProps {
  partyCode: string;
  wishlistItems: WishlistItem[];
  session: SavedSession | null;
  drawResult: DrawResult | null;
  onRefresh: () => Promise<void>;
}

function safeExternalUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function WishlistBoardTab({
  partyCode,
  wishlistItems,
  session,
  drawResult,
  onRefresh,
}: WishlistBoardTabProps) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [priceEstimate, setPriceEstimate] = useState("");
  const [link, setLink] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function handleSurpriseIdea() {
    const pick =
      SURPRISE_IDEAS[Math.floor(Math.random() * SURPRISE_IDEAS.length)];
    setTitle(pick.title);
    setNotes(pick.notes);
  }

  const [filter, setFilter] = useState<"all" | "mine" | "match">("all");
  const [search, setSearch] = useState("");

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wishlistItems.filter((item) => {
      if (filter === "mine" && session && item.participant_id !== session.participantId) {
        return false;
      }
      if (
        filter === "match" &&
        drawResult &&
        item.participant_id !== drawResult.receiver.id
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.participant_name.toLowerCase().includes(q) ||
        (item.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [wishlistItems, filter, search, session, drawResult]);

  async function handleAddWish(e: FormEvent) {
    e.preventDefault();
    if (!session) return;
    setPostError(null);
    setPosting(true);
    try {
      const supabase = getSupabase();
      const { error } = await supabase.rpc("add_wishlist_item", {
        p_code: partyCode,
        p_participant_id: session.participantId,
        p_pin: session.pin,
        p_title: title.trim(),
        p_notes: notes.trim() || null,
        p_link: link.trim() || null,
        p_price_estimate: priceEstimate.trim() || null,
      });
      if (error) throw new Error(error.message);

      setTitle("");
      setNotes("");
      setPriceEstimate("");
      setLink("");
      confetti({
        particleCount: 40,
        spread: 55,
        origin: { y: 0.7 },
        colors: ["#b91c1c", "#15803d", "#f59e0b"],
      });
      setToast(
        HOLIDAY_TOASTS[Math.floor(Math.random() * HOLIDAY_TOASTS.length)]
      );
      setTimeout(() => setToast(null), 3500);
      await onRefresh();
    } catch (err) {
      setPostError(
        err instanceof Error ? err.message : "Could not post wishlist item."
      );
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(itemId: string) {
    if (!session) return;
    setDeletingId(itemId);
    try {
      const supabase = getSupabase();
      const { error } = await supabase.rpc("delete_wishlist_item", {
        p_code: partyCode,
        p_participant_id: session.participantId,
        p_pin: session.pin,
        p_item_id: itemId,
      });
      if (error) throw new Error(error.message);
      await onRefresh();
    } catch {
      await onRefresh();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Post a Wish iOS Card */}
      {session && (
        <form
          onSubmit={handleAddWish}
          className="ios-sheet rounded-[26px] border border-white/75 p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-stone-900">
              Pin to Wishlist Board
            </h2>
            <button
              type="button"
              onClick={handleSurpriseIdea}
              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-300/70 transition hover:bg-amber-200 active:scale-95"
            >
              <Wand2 className="h-3 w-3" />
              Surprise Idea
            </button>
          </div>

          <div className="divide-y divide-stone-200/80 overflow-hidden rounded-[18px] bg-stone-100/75 ring-1 ring-stone-200/80">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Gift idea (e.g. Insulated tumbler, Cozy socks)"
              className="w-full bg-transparent px-3.5 py-2.5 text-sm font-medium text-stone-900 placeholder:text-stone-400 outline-none"
            />

            <div className="grid grid-cols-2 divide-x divide-stone-200/80">
              <input
                type="text"
                value={priceEstimate}
                onChange={(e) => setPriceEstimate(e.target.value)}
                placeholder="Est. price (optional)"
                className="w-full bg-transparent px-3.5 py-2 text-xs font-medium text-stone-900 placeholder:text-stone-400 outline-none"
              />
              <input
                type="text"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="Shop link (optional)"
                className="w-full bg-transparent px-3.5 py-2 text-xs font-medium text-stone-900 placeholder:text-stone-400 outline-none"
              />
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Size, preferred color, or helpful hints (optional)"
              className="w-full resize-none bg-transparent px-3.5 py-2 text-xs font-medium text-stone-900 placeholder:text-stone-400 outline-none"
            />
          </div>

          {postError && (
            <p className="rounded-2xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {postError}
            </p>
          )}
          {toast && (
            <p className="animate-pop-in rounded-2xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/70">
              {toast}
            </p>
          )}

          <button
            type="submit"
            disabled={posting}
            className="flex w-full items-center justify-center gap-1.5 rounded-[16px] bg-gradient-to-b from-red-600 to-red-700 py-3 text-sm font-semibold text-white shadow-md shadow-red-800/20 transition hover:brightness-105 disabled:opacity-60 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            {posting ? "Pinning..." : "Pin Wish to Board"}
          </button>
        </form>
      )}

      {/* iOS Search Bar & Filter Pills */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by classmate name or gift..."
            className="ios-sheet w-full rounded-[16px] border border-white/75 py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
              filter === "all"
                ? "bg-stone-900 text-white shadow-xs"
                : "bg-white/80 text-stone-600 ring-1 ring-stone-200/80 hover:bg-white"
            }`}
          >
            All Wishes ({wishlistItems.length})
          </button>
          {drawResult && (
            <button
              type="button"
              onClick={() => setFilter("match")}
              className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                filter === "match"
                  ? "bg-red-700 text-white shadow-xs"
                  : "bg-red-50 text-red-800 ring-1 ring-red-200 hover:bg-red-100"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {drawResult.receiver.display_name}
            </button>
          )}
          {session && (
            <button
              type="button"
              onClick={() => setFilter("mine")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                filter === "mine"
                  ? "bg-emerald-800 text-white shadow-xs"
                  : "bg-white/80 text-stone-600 ring-1 ring-stone-200/80 hover:bg-white"
              }`}
            >
              My Wishes
            </button>
          )}
        </div>
      </div>

      {/* Digital Board Cards */}
      {filteredItems.length === 0 ? (
        <div className="ios-sheet rounded-[26px] border border-white/75 p-8 text-center">
          <Heart className="mx-auto h-8 w-8 text-red-300" />
          <p className="mt-2 font-semibold text-stone-800">
            No wishlist items yet
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {session
              ? "Pin your first gift idea above so your match knows what to get!"
              : "Sign in above to pin your gift ideas to the board."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredItems.map((item) => {
            const isMine = session?.participantId === item.participant_id;
            const isMatch = drawResult?.receiver.id === item.participant_id;
            const url = safeExternalUrl(item.link);

            return (
              <article
                key={item.id}
                className={`animate-pop-in ios-sheet rounded-[22px] border p-4 transition ${
                  isMatch
                    ? "border-red-300 bg-gradient-to-br from-white to-red-50/60 ring-2 ring-red-400/50"
                    : "border-white/80"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-800">
                      {item.participant_name}
                    </span>
                    {isMatch && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800">
                        <Sparkles className="h-3 w-3" /> Your Match
                      </span>
                    )}
                    {item.price_estimate && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                        {item.price_estimate}
                      </span>
                    )}
                  </div>

                  {isMine && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      disabled={deletingId === item.id}
                      aria-label="Delete wishlist item"
                      className="rounded-xl p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <h3 className="mt-2 text-base font-bold text-stone-900">
                  {item.title}
                </h3>

                {item.notes && (
                  <p className="mt-1 text-sm text-stone-600">{item.notes}</p>
                )}

                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2.5 inline-flex items-center gap-1 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                  >
                    Open Gift Link
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
