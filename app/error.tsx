'use client';

import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <Navbar />
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center">
        <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#B42318] mb-2">
          Something went wrong
        </span>
        <h1 className="font-heading text-3xl font-bold tracking-[-0.02em] text-[#171717] mb-3">
          Unable to load this page
        </h1>
        <p className="text-[14px] text-[#6B6B6B] max-w-md mb-8">
          {error.message || 'An unexpected error occurred. Please try again.'}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="px-5 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 bg-white hover:bg-[#F6F6F4] border border-[#E5E5E5] text-[#171717] text-[13px] font-medium rounded-md transition-colors"
          >
            Back to Shop
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
