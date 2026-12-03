import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fffbf5] px-4">
      <div className="max-w-sm rounded-3xl bg-white p-8 text-center shadow-md ring-1 ring-stone-200">
        <p className="text-3xl">🎄</p>
        <h1 className="mt-3 font-display text-2xl font-bold text-stone-900">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm text-stone-500">
          The page you are looking for doesn&apos;t exist.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-red-700 px-5 py-3 text-sm font-semibold text-white hover:bg-red-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
      </div>
    </main>
  );
}
