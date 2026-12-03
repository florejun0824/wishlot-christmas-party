import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes("your-project-id");

let cachedClient: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey);
  }
  return cachedClient;
}

export type PartyStatus = "lobby" | "drawing" | "completed";

export interface Party {
  id: string;
  code: string;
  name: string;
  host_name: string;
  budget: string | null;
  event_date: string | null;
  status: PartyStatus;
  created_at: string;
}

export interface Participant {
  id: string;
  display_name: string;
  has_drawn: boolean;
  drawn_at: string | null;
  created_at: string;
}

export interface WishlistItem {
  id: string;
  party_id: string;
  participant_id: string;
  participant_name: string;
  title: string;
  notes: string | null;
  link: string | null;
  price_estimate: string | null;
  created_at: string;
}

export interface PartyState {
  party: Party;
  participants: Participant[];
  wishlist_items: WishlistItem[];
}

export interface DrawResult {
  receiver: {
    id: string;
    display_name: string;
  };
  already_drawn: boolean;
}
