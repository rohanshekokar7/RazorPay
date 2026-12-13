'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  MapPin,
  ShoppingBag,
  Heart,
  Mic,
  User,
  Package,
  Clock,
  X,
  ChevronDown,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useToast } from '@/context/ToastContext';

export const STORE_CATEGORIES = [
  'Footwear',
  'Clothing',
  'Watches',
  'Jewellery',
  'Sports & Fitness',
  'Home Furnishing',
  'Pens & Stationery',
  'Bags, Wallets & Belts',
];

interface NavbarProps {
  globalSearch?: string;
  setGlobalSearch?: (search: string) => void;
  activeCategory?: string;
  setActiveCategory?: (cat: string) => void;
  onCategorySelect?: (cat: string) => void;
}

interface AutocompleteItem {
  id: string;
  name: string;
  price: number;
  category?: string | null;
}

export function Navbar({
  globalSearch = '',
  setGlobalSearch,
  activeCategory = '',
  setActiveCategory,
  onCategorySelect,
}: NavbarProps) {
  const { cart, openCart } = useCart();
  const { wishlist } = useWishlist();
  const { showToast } = useToast();
  const router = useRouter();

  const [showLocationModal, setShowLocationModal] = useState(false);
  const [location, setLocation] = useState('Mumbai 400001');
  const [tempLocation, setTempLocation] = useState('');
  const [userName, setUserName] = useState<string | null>(null);

  const [localSearch, setLocalSearch] = useState(globalSearch);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<AutocompleteItem[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    queueMicrotask(() => setLocalSearch(globalSearch));
  }, [globalSearch]);

  useEffect(() => {
    const savedName = localStorage.getItem('userName');
    const savedLocation = localStorage.getItem('userLocation');
    const savedRecent = localStorage.getItem('buybuddy_recent_searches');
    queueMicrotask(() => {
      if (savedName) setUserName(savedName);
      if (savedLocation) setLocation(savedLocation);
      if (savedRecent) {
        try {
          const parsed = JSON.parse(savedRecent);
          if (Array.isArray(parsed)) setRecentSearches(parsed);
        } catch {
          // Ignore parse errors
        }
      }
    });
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const query = localSearch.trim();
    if (!query || query.length < 2) {
      queueMicrotask(() => setSuggestions([]));
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/products?limit=5&search=${encodeURIComponent(query)}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.products || []);
        }
      } catch {
        // Ignore autocomplete network errors
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [localSearch]);

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const updated = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
      try {
        localStorage.setItem('buybuddy_recent_searches', JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
  };

  const applySearch = (val: string) => {
    setLocalSearch(val);
    if (setGlobalSearch) {
      setGlobalSearch(val);
      if (setActiveCategory) setActiveCategory('');
    } else {
      router.push(`/?q=${encodeURIComponent(val)}`);
    }
    if (val.trim()) saveRecentSearch(val);
    setIsSearchFocused(false);
  };

  const handleSearchInput = (val: string) => {
    setLocalSearch(val);
    if (setGlobalSearch) {
      setGlobalSearch(val);
    }
  };

  const handleCategoryClick = (cat: string) => {
    if (onCategorySelect) {
      onCategorySelect(cat);
    } else if (setActiveCategory) {
      setActiveCategory(cat);
      if (setGlobalSearch) setGlobalSearch('');
    } else {
      router.push(cat ? `/?c=${encodeURIComponent(cat)}` : '/');
    }
  };

  const handleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Voice search is not supported in this browser.', 'info');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      setIsListening(true);

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          applySearch(transcript);
          showToast(`Searching for "${transcript}"`, 'info');
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
        showToast('Could not capture voice search.', 'error');
      };
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
      showToast('Unable to start voice search.', 'error');
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.', 'error');
      return;
    }

    setTempLocation('Locating...');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json();
          const city = data.address?.city || data.address?.town || data.address?.village || data.address?.state_district || 'Unknown';
          const postcode = data.address?.postcode || '';
          const formatted = `${city} ${postcode}`.trim();
          setLocation(formatted);
          localStorage.setItem('userLocation', formatted);
          setTempLocation('');
          setShowLocationModal(false);
          showToast(`Delivery location updated to ${formatted}`, 'success');
        } catch {
          setTempLocation('');
          showToast('Failed to resolve location.', 'error');
        }
      },
      () => {
        setTempLocation('');
        showToast('Location permission denied.', 'error');
      }
    );
  };

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-[#FFFFFF] text-[#171717] border-b border-[#E5E5E5]">
        {/* Primary Retail Header */}
        <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Custom Wordmark */}
          <Link
            href="/"
            onClick={() => {
              if (setGlobalSearch) setGlobalSearch('');
              if (setActiveCategory) setActiveCategory('');
            }}
            className="flex items-center gap-2.5 shrink-0 focus:outline-none group"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="3" y="6" width="18" height="15" rx="2" stroke="#171717" strokeWidth="1.75" />
              <path d="M8 6V5a4 4 0 0 1 8 0v1" stroke="#171717" strokeWidth="1.75" strokeLinecap="round" />
              <circle cx="12" cy="13.5" r="2" fill="#087F8C" />
            </svg>
            <span className="font-heading text-[19px] font-bold tracking-[-0.03em] text-[#171717]">
              BuyBuddy<span className="text-[#087F8C] font-semibold ml-1">AI</span>
            </span>
          </Link>

          {/* Spacious Central Search Bar */}
          <div ref={searchBoxRef} className="relative flex-1 max-w-xl">
            <div className="flex items-center h-10 bg-[#F6F6F4] border border-transparent focus-within:bg-[#FFFFFF] focus-within:border-[#171717] rounded-lg px-3 gap-2.5 transition-colors">
              <Search className="w-4 h-4 text-[#6B6B6B] shrink-0" />
              <input
                type="text"
                aria-label="Search products"
                placeholder="Search for products, brands, or categories..."
                value={localSearch}
                onFocus={() => setIsSearchFocused(true)}
                onChange={(e) => handleSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applySearch(localSearch);
                }}
                className="flex-1 h-full text-[14px] text-[#171717] bg-transparent placeholder:text-[#6B6B6B] focus:outline-none min-w-0"
              />
              {localSearch && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => applySearch('')}
                  className="p-1 text-[#6B6B6B] hover:text-[#171717] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label="Voice search"
                onClick={handleVoiceSearch}
                className={`p-1 transition-colors ${
                  isListening ? 'text-[#087F8C] animate-pulse' : 'text-[#6B6B6B] hover:text-[#171717]'
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>

            {/* Autocomplete & Recent Searches Dropdown */}
            {isSearchFocused && (suggestions.length > 0 || recentSearches.length > 0) && (
              <div className="absolute left-0 right-0 top-12 bg-white text-[#171717] rounded-lg shadow-lg border border-[#E5E5E5] overflow-hidden z-50">
                {suggestions.length > 0 && (
                  <div className="p-2">
                    <div className="px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#6B6B6B]">
                      Products
                    </div>
                    {suggestions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          saveRecentSearch(item.name);
                          setIsSearchFocused(false);
                          router.push(`/products/${item.id}`);
                        }}
                        className="w-full px-3 py-2 rounded-md hover:bg-[#F6F6F4] flex items-center justify-between gap-3 text-left transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#171717] truncate">{item.name}</p>
                          {item.category && (
                            <p className="text-[12px] text-[#6B6B6B] truncate">{item.category}</p>
                          )}
                        </div>
                        <span className="text-[13px] font-semibold text-[#171717] shrink-0">
                          ₹{item.price.toLocaleString('en-IN')}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {recentSearches.length > 0 && (
                  <div className="p-2 border-t border-[#E5E5E5] bg-[#F6F6F4]">
                    <div className="px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[#6B6B6B]">
                      Recent
                    </div>
                    <div className="flex flex-wrap gap-2 px-3 py-1.5">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => applySearch(term)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#E5E5E5] hover:border-[#171717] text-[12px] text-[#171717] transition-colors"
                        >
                          <Clock className="w-3 h-3 text-[#6B6B6B]" />
                          <span className="max-w-[160px] truncate">{term}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Monochromatic Retail Actions */}
          <div className="flex items-center gap-2 md:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setShowLocationModal(true)}
              className="hidden xl:flex items-center gap-1.5 text-left text-[13px] text-[#171717] hover:text-[#6B6B6B] transition-colors"
            >
              <MapPin className="w-[18px] h-[18px] text-[#171717] shrink-0" strokeWidth={1.6} />
              <div className="leading-tight">
                <span className="block text-[11px] text-[#6B6B6B]">Deliver to</span>
                <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-[#171717] max-w-[120px] truncate">
                  {location}
                  <ChevronDown className="w-3 h-3 text-[#6B6B6B]" />
                </span>
              </div>
            </button>

            <div className="hidden xl:block h-5 w-px bg-[#E5E5E5]" />

            <Link
              href={userName ? '/account' : '/login'}
              className="hidden md:flex items-center gap-1.5 text-[13px] font-medium text-[#171717] hover:text-[#6B6B6B] transition-colors"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.6} />
              <span className="max-w-[80px] truncate">{userName || 'Sign In'}</span>
            </Link>

            <Link
              href="/orders"
              className="hidden lg:flex items-center gap-1.5 text-[13px] font-medium text-[#171717] hover:text-[#6B6B6B] transition-colors"
            >
              <Package className="w-[18px] h-[18px]" strokeWidth={1.6} />
              <span>Orders</span>
            </Link>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="relative p-1.5 text-[#171717] hover:text-[#6B6B6B] transition-colors"
            >
              <Heart className="w-[19px] h-[19px]" strokeWidth={1.6} />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-1 bg-[#111827] text-white text-[10px] font-semibold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openCart}
              aria-label="Open shopping bag"
              className="relative p-1.5 text-[#171717] hover:text-[#6B6B6B] transition-colors"
            >
              <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={1.6} />
              <span className="absolute -top-0.5 -right-1 bg-[#111827] text-white text-[10px] font-semibold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Minimal Secondary Category Row (Plain text + subtle active underline) */}
        <nav
          aria-label="Product Categories"
          className="bg-[#FFFFFF] border-t border-[#E5E5E5]"
        >
          <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-10 flex items-center gap-6 overflow-x-auto whitespace-nowrap hide-scrollbar h-11">
            <button
              type="button"
              onClick={() => handleCategoryClick('')}
              className={`h-full inline-flex items-center text-[13px] border-b-2 transition-colors shrink-0 ${
                !activeCategory
                  ? 'border-[#087F8C] text-[#171717] font-semibold'
                  : 'border-transparent text-[#6B6B6B] hover:text-[#171717] font-medium'
              }`}
            >
              All Categories
            </button>

            {STORE_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryClick(cat)}
                  className={`h-full inline-flex items-center text-[13px] border-b-2 transition-colors shrink-0 ${
                    isActive
                      ? 'border-[#087F8C] text-[#171717] font-semibold'
                      : 'border-transparent text-[#6B6B6B] hover:text-[#171717] font-medium'
                  }`}
                >
                  {cat === 'Bags, Wallets & Belts' ? 'Bags & Accessories' : cat}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Location Modal */}
      {showLocationModal && (
        <div
          className="fixed inset-0 bg-[#111827]/40 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Choose delivery location"
        >
          <div className="bg-white rounded-lg w-full max-w-md overflow-hidden shadow-xl border border-[#E5E5E5]">
            <div className="px-5 py-4 border-b border-[#E5E5E5] font-semibold text-[15px] text-[#171717] flex justify-between items-center">
              <span>Choose delivery location</span>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                aria-label="Close location modal"
                className="p-1 text-[#6B6B6B] hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-[13px] text-[#6B6B6B]">
                Delivery options and estimated arrival times adjust based on your PIN code or city.
              </p>
              <div className="flex flex-col gap-2">
                <label className="text-[12px] font-medium text-[#6B6B6B]">PIN code or city</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tempLocation}
                    onChange={(e) => setTempLocation(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && tempLocation.trim()) {
                        setLocation(tempLocation.trim());
                        localStorage.setItem('userLocation', tempLocation.trim());
                        setShowLocationModal(false);
                      }
                    }}
                    className="flex-1 border border-[#E5E5E5] rounded-md px-3 py-2 text-[14px] focus:outline-none focus:border-[#171717] text-[#171717]"
                    placeholder="e.g. Mumbai 400001"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (tempLocation.trim() && tempLocation !== 'Locating...') {
                        setLocation(tempLocation.trim());
                        localStorage.setItem('userLocation', tempLocation.trim());
                        setShowLocationModal(false);
                        showToast(`Delivery location set to ${tempLocation.trim()}`, 'success');
                      }
                    }}
                    className="px-4 py-2 bg-[#111827] hover:bg-black text-white rounded-md text-[13px] font-medium transition-colors"
                  >
                    Apply
                  </button>
                </div>

                <div className="flex items-center gap-2 my-1">
                  <div className="h-px bg-[#E5E5E5] flex-1" />
                  <span className="text-[11px] text-[#6B6B6B] uppercase">Or</span>
                  <div className="h-px bg-[#E5E5E5] flex-1" />
                </div>

                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  className="w-full py-2.5 bg-[#FFFFFF] hover:bg-[#F6F6F4] border border-[#E5E5E5] text-[#171717] rounded-md text-[13px] font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <MapPin className="w-4 h-4 text-[#087F8C]" />
                  <span>Use my current location</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
