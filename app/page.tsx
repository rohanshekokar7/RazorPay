'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Home as HomeIcon, LayoutGrid, Heart, ShoppingBag, MessageSquare } from 'lucide-react';
import { ChatInterface } from '@/components/ChatInterface';
import { AuditTrailConsole, AuditLog } from '@/components/AuditTrailConsole';
import { ProductGrid, type AiGridFilter } from '@/components/ProductGrid';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';

export default function Home() {
  const { cart, openCart } = useCart();
  const { wishlist } = useWishlist();

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [simulatePaymentTick, setSimulatePaymentTick] = useState(0);
  const [showConsole] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [aiFilter, setAiFilter] = useState<AiGridFilter | null>(null);
  const [externalMessage, setExternalMessage] = useState<{ text: string; timestamp: number }>();

  const [isAssistantOpen, setIsAssistantOpen] = useState(false);

  useEffect(() => {
    if (isAssistantOpen) {
      document.title = 'Shopping Assistant | BuyBuddy AI';
    } else if (activeCategory) {
      const label = activeCategory === 'Bags, Wallets & Belts' ? 'Bags & Accessories' : activeCategory;
      document.title = `${label} | BuyBuddy AI`;
    } else if (globalSearch.trim()) {
      document.title = 'Search Results | BuyBuddy AI';
    } else {
      document.title = 'BuyBuddy AI | Shop Smarter';
    }
  }, [activeCategory, globalSearch, isAssistantOpen]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    const c = params.get('c');
    const ask = params.get('ask');
    queueMicrotask(() => {
      if (q) setGlobalSearch(q);
      if (c) setActiveCategory(c);
      if (ask) {
        setIsAssistantOpen(true);
        setExternalMessage({ text: ask, timestamp: Date.now() });
      }
    });
  }, []);

  const handleLogsReceived = (newLogs: AuditLog[]) => {
    setLogs((prev) => [...prev, ...newLogs]);
  };

  const handleSimulatePayment = () => {
    setSimulatePaymentTick((prev) => prev + 1);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <Navbar
        globalSearch={globalSearch}
        setGlobalSearch={(val) => {
          setGlobalSearch(val);
          setAiFilter(null);
        }}
        activeCategory={activeCategory}
        setActiveCategory={(cat) => {
          setActiveCategory(cat);
          setAiFilter(null);
        }}
      />

      {/* Natural-Scrolling Retail Workspace */}
      <div className="flex-1 flex w-full relative pb-16 lg:pb-0">
        {/* Main Storefront */}
        <main className="flex-1 min-w-0">
          <ProductGrid
            searchQuery={globalSearch}
            activeCategory={activeCategory}
            onCategoryChange={(cat) => {
              setActiveCategory(cat);
              setAiFilter(null);
            }}
            onSearchChange={(q) => {
              setGlobalSearch(q);
              setAiFilter(null);
            }}
            aiFilter={aiFilter}
            onClearAiFilter={() => setAiFilter(null)}
            isAssistantOpen={isAssistantOpen}
            onAskAi={(text) => {
              setIsAssistantOpen(true);
              setExternalMessage({ text, timestamp: Date.now() });
            }}
          />
        </main>

        {/* Docked Desktop Assistant (390-420px when open, independently scrollable) */}
        {isAssistantOpen && (
          <aside className="hidden lg:flex w-[390px] xl:w-[420px] shrink-0 sticky top-[108px] h-[calc(100vh-108px)] border-l border-[#E5E5E5] bg-[#FFFFFF] flex-col">
            <ChatInterface
              onLogsReceived={handleLogsReceived}
              simulatePaymentTick={simulatePaymentTick}
              externalMessageTrigger={externalMessage}
              onCollapse={() => setIsAssistantOpen(false)}
              onApplyGridFilter={(filter) => setAiFilter(filter)}
            />
          </aside>
        )}

        {/* Developer Console (when enabled) */}
        {showConsole && (
          <section className="w-1/3 flex-none hidden lg:flex flex-col border-l border-[#E5E5E5]">
            <AuditTrailConsole logs={logs} onSimulatePayment={handleSimulatePayment} />
          </section>
        )}
      </div>

      {/* Discreet Desktop "Ask BuyBuddy" Trigger when Collapsed */}
      {!isAssistantOpen && (
        <button
          type="button"
          onClick={() => setIsAssistantOpen(true)}
          className="hidden lg:inline-flex fixed bottom-6 right-6 z-40 items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#111827] hover:bg-black text-white text-[13px] font-medium shadow-lg transition-colors"
        >
          <span className="w-2 h-2 rounded-full bg-[#087F8C]" />
          <span>Ask BuyBuddy</span>
        </button>
      )}

      {/* Mobile / Tablet Full-Screen Assistant */}
      {isAssistantOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#FFFFFF] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="BuyBuddy Assistant"
        >
          <div className="bg-white h-full flex flex-col overflow-hidden">
            <ChatInterface
              onLogsReceived={handleLogsReceived}
              simulatePaymentTick={simulatePaymentTick}
              externalMessageTrigger={externalMessage}
              onCollapse={() => setIsAssistantOpen(false)}
              onApplyGridFilter={(filter) => setAiFilter(filter)}
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <Footer />

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white border-t border-[#E5E5E5] px-2 flex items-center justify-around"
      >
        <button
          type="button"
          onClick={() => {
            setActiveCategory('');
            setGlobalSearch('');
            setAiFilter(null);
            setIsAssistantOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#171717]"
        >
          <HomeIcon className="w-5 h-5" strokeWidth={1.6} />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsAssistantOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B6B6B]"
        >
          <LayoutGrid className="w-5 h-5" strokeWidth={1.6} />
          <span>Categories</span>
        </button>

        <button
          type="button"
          onClick={() => setIsAssistantOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#087F8C]"
        >
          <MessageSquare className="w-5 h-5" strokeWidth={1.75} />
          <span>Ask AI</span>
        </button>

        <Link
          href="/wishlist"
          className="relative flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B6B6B]"
        >
          <Heart className="w-5 h-5" strokeWidth={1.6} />
          {wishlist.length > 0 && (
            <span className="absolute -top-1 right-0 bg-[#111827] text-white text-[9px] font-semibold px-1 rounded-full">
              {wishlist.length}
            </span>
          )}
          <span>Wishlist</span>
        </Link>

        <button
          type="button"
          onClick={openCart}
          className="relative flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#6B6B6B]"
        >
          <ShoppingBag className="w-5 h-5" strokeWidth={1.6} />
          {cartCount > 0 && (
            <span className="absolute -top-1 right-0 bg-[#111827] text-white text-[9px] font-semibold px-1 rounded-full">
              {cartCount}
            </span>
          )}
          <span>Bag</span>
        </button>
      </nav>
    </div>
  );
}
