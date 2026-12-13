import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <Navbar />
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center">
        <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#6B6B6B] mb-2">
          404
        </span>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#171717] mb-3">
          Page not found
        </h1>
        <p className="text-[14px] text-[#6B6B6B] max-w-md mb-8">
          The page you are looking for does not exist or may have been moved.
        </p>
        <Link
          href="/"
          className="px-6 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors"
        >
          Back to Shop
        </Link>
      </main>
      <Footer />
    </div>
  );
}
