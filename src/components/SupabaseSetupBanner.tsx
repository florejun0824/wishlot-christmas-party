"use client";

import { AlertTriangle } from "lucide-react";

export function SupabaseSetupBanner() {
  return (
    <div className="mx-auto mb-6 max-w-md rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">Supabase Setup Required</p>
          <p className="mt-1 text-amber-900/90">
            Add <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to your{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">.env.local</code> (or Vercel Environment Variables) and run{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">supabase/schema.sql</code> in Supabase SQL Editor.
          </p>
        </div>
      </div>
    </div>
  );
}
