import type { Metadata } from "next";
import Image from "next/image";
import LoginForm from "@/features/auth/components/LoginForm";
import { safeNextPath, type SessionEndReason } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in | Nida's Salon POS" };

type SearchParams = Promise<{ next?: string | string[]; reason?: string | string[] }>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const reason = first(params.reason);

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Image src="/logo.png" alt="" width={56} height={56} className="mb-4 rounded-lg" priority />
          <h1 className="text-xl font-semibold text-stone-900">Nida&apos;s Salon</h1>
          <p className="mt-1 text-sm text-stone-500">Sign in to the point of sale</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
          <LoginForm
            next={safeNextPath(first(params.next))}
            reason={reason === "expired" || reason === "invalid" ? (reason as SessionEndReason) : null}
          />
        </div>
      </div>
    </main>
  );
}
