import Link from 'next/link';

export function Footer() {
  return (
    <footer className="bg-[#FFFFFF] border-t border-[#E5E5E5] mt-auto">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-10 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <Link href="/" className="inline-flex items-center gap-2">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="6" width="18" height="15" rx="2" stroke="#171717" strokeWidth="1.75" />
              <path d="M8 6V5a4 4 0 0 1 8 0v1" stroke="#171717" strokeWidth="1.75" strokeLinecap="round" />
              <circle cx="12" cy="13.5" r="2" fill="#087F8C" />
            </svg>
            <span className="font-heading text-[16px] font-bold tracking-[-0.03em] text-[#171717]">
              BuyBuddy<span className="text-[#087F8C] font-semibold ml-1">AI</span>
            </span>
          </Link>
          <p className="text-[12px] text-[#6B6B6B]">
            Discover, compare and shop smarter with your personal AI shopping assistant.
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-[#6B6B6B]">
          <Link href="/" className="hover:text-[#171717] transition-colors">Shop</Link>
          <Link href="/orders" className="hover:text-[#171717] transition-colors">My Orders</Link>
          <Link href="/wishlist" className="hover:text-[#171717] transition-colors">Wishlist</Link>
          <Link href="/cart" className="hover:text-[#171717] transition-colors">Cart</Link>
          <Link href="/account" className="hover:text-[#171717] transition-colors">Account</Link>
        </nav>
      </div>
    </footer>
  );
}
