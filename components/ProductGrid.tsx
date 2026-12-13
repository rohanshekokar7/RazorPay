'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Package,
  Heart,
  Plus,
  Check,
  Eye,
  SlidersHorizontal,
  X,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { ProductImage } from '@/components/ProductImage';
import { useCart, type Product } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useToast } from '@/context/ToastContext';
import { STORE_CATEGORIES } from '@/components/Navbar';

export interface AiGridFilter {
  search?: string;
  category?: string;
  maxPrice?: number;
  label?: string;
}

interface ProductGridProps {
  searchQuery?: string;
  activeCategory?: string;
  onCategoryChange?: (cat: string) => void;
  onSearchChange?: (q: string) => void;
  onAskAi?: (text: string) => void;
  aiFilter?: AiGridFilter | null;
  onClearAiFilter?: () => void;
  isAssistantOpen?: boolean;
}

function getDiscountPercent(product: Product): number {
  if (!product.originalPrice || product.originalPrice <= product.price) return 0;
  return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
}

export function ProductGrid({
  searchQuery = '',
  activeCategory = '',
  onCategoryChange,
  onSearchChange,
  onAskAi,
  aiFilter,
  onClearAiFilter,
  isAssistantOpen = false,
}: ProductGridProps) {
  const { addToCart, recentlyViewed, recordRecentlyViewed } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { showToast } = useToast();

  const catalogRef = useRef<HTMLDivElement>(null);
  const dealsScrollRef = useRef<HTMLDivElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [bestDeals, setBestDeals] = useState<Product[]>([]);
  const [categoryImages, setCategoryImages] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);

  // Filters & Sorting
  const [sort, setSort] = useState('relevance');
  const [priceBucket, setPriceBucket] = useState<'all' | 'under500' | '500to1500' | '1500to3000' | 'over3000'>('all');
  const [minDiscount, setMinDiscount] = useState<number>(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);

  // Card interactions
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    queueMicrotask(() => setPage(1));
  }, [activeCategory, sort, priceBucket, minDiscount, inStockOnly, aiFilter]);

  useEffect(() => {
    let cancelled = false;
    const loadProducts = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set('page', String(page));
        params.set('limit', '24');

        const effectiveSearch = aiFilter?.search ?? debouncedSearch;
        const effectiveCategory = aiFilter?.category ?? activeCategory;
        if (effectiveSearch) params.set('search', effectiveSearch);
        if (effectiveCategory) params.set('category', effectiveCategory);

        let minP: number | undefined;
        let maxP: number | undefined;
        if (priceBucket === 'under500') maxP = 500;
        if (priceBucket === '500to1500') { minP = 500; maxP = 1500; }
        if (priceBucket === '1500to3000') { minP = 1500; maxP = 3000; }
        if (priceBucket === 'over3000') minP = 3000;
        if (aiFilter?.maxPrice) {
          maxP = maxP ? Math.min(maxP, aiFilter.maxPrice) : aiFilter.maxPrice;
        }
        if (minP !== undefined) params.set('minPrice', String(minP));
        if (maxP !== undefined) params.set('maxPrice', String(maxP));

        if (minDiscount > 0) params.set('minDiscount', String(minDiscount));
        if (inStockOnly) params.set('inStockOnly', 'true');
        if (sort !== 'relevance') params.set('sort', sort);
        if (bestDeals.length === 0) params.set('includeMeta', 'true');

        const res = await fetch(`/api/products?${params.toString()}`);
        const data = await res.json();
        if (!cancelled) {
          setProducts(data.products || []);
          setTotalPages(data.pagination?.totalPages || 1);
          setTotalCount(data.pagination?.total || 0);
          if (data.meta?.bestDeals) setBestDeals(data.meta.bestDeals);
          if (data.meta?.categoryImages) setCategoryImages(data.meta.categoryImages);
        }
      } catch (error) {
        console.error('Failed to fetch products', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadProducts();
    return () => { cancelled = true; };
  }, [page, debouncedSearch, activeCategory, sort, priceBucket, minDiscount, inStockOnly, aiFilter, bestDeals.length]);

  const handleAddToCart = (product: Product, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    addToCart({ ...product, description: product.description || '' });
    setJustAddedId(product.id);
    showToast(`Added "${product.name.slice(0, 32)}${product.name.length > 32 ? '…' : ''}" to bag`, 'success');
    setTimeout(() => setJustAddedId((curr) => (curr === product.id ? null : curr)), 1400);
  };

  const handleWishlist = (product: Product, e: React.MouseEvent) => {
    e.stopPropagation();
    const added = toggleWishlist(product);
    showToast(added ? 'Saved to wishlist' : 'Removed from wishlist', 'info');
  };

  const openQuickView = (product: Product) => {
    recordRecentlyViewed(product);
    setSelectedProduct(product);
  };

  const resetAllFilters = () => {
    setSort('relevance');
    setPriceBucket('all');
    setMinDiscount(0);
    setInStockOnly(false);
    if (onCategoryChange) onCategoryChange('');
    if (onSearchChange) onSearchChange('');
    if (onClearAiFilter) onClearAiFilter();
  };

  const scrollDeals = (dir: 'left' | 'right') => {
    if (!dealsScrollRef.current) return;
    const offset = dir === 'left' ? -360 : 360;
    dealsScrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    Boolean(activeCategory) ||
    Boolean(aiFilter) ||
    priceBucket !== 'all' ||
    minDiscount > 0 ||
    inStockOnly ||
    sort !== 'relevance';

  const activeFilterCount =
    (priceBucket !== 'all' ? 1 : 0) +
    (minDiscount > 0 ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const gridColsClass = isAssistantOpen
    ? 'grid-cols-2 md:grid-cols-3'
    : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5';

  const heroProducts = bestDeals.slice(0, 3);

  return (
    <div className="w-full bg-[#FFFFFF]">
      {/* Quick View Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111827]/45"
          role="dialog"
          aria-modal="true"
          aria-label={selectedProduct.name}
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="bg-white rounded-lg max-w-2xl w-full shadow-2xl border border-[#E5E5E5] overflow-hidden flex flex-col sm:flex-row max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:w-1/2 bg-[#F6F6F4] p-6 flex items-center justify-center relative">
              <ProductImage
                product={selectedProduct}
                width={500}
                height={500}
                className="max-h-72 w-full object-contain"
              />
            </div>

            <div className="sm:w-1/2 p-6 flex flex-col overflow-y-auto">
              <div className="flex items-start justify-between gap-2 mb-2">
                {selectedProduct.category && (
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#6B6B6B]">
                    {selectedProduct.category}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  aria-label="Close quick view"
                  className="p-1 text-[#6B6B6B] hover:text-[#171717] ml-auto"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <h3 className="font-heading text-lg font-semibold text-[#171717] leading-snug mb-3">
                {selectedProduct.name}
              </h3>

              <div className="flex items-baseline gap-2.5 mb-2">
                <span className="text-xl font-bold text-[#171717]">
                  ₹{selectedProduct.price.toLocaleString('en-IN')}
                </span>
                {selectedProduct.originalPrice && selectedProduct.originalPrice > selectedProduct.price && (
                  <>
                    <span className="text-sm text-[#6B6B6B] line-through">
                      ₹{selectedProduct.originalPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs font-semibold text-[#B42318]">
                      {getDiscountPercent(selectedProduct)}% off
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs font-medium mb-4">
                <span className={selectedProduct.inStock ? 'text-[#15803D]' : 'text-[#B42318]'}>
                  {selectedProduct.inStock ? 'In Stock' : 'Out of Stock'}
                </span>
              </p>

              <p className="text-[13px] text-[#6B6B6B] leading-relaxed mb-6 line-clamp-4">
                {selectedProduct.description || 'Verified product from the BuyBuddy AI catalog.'}
              </p>

              <div className="mt-auto space-y-2.5">
                <button
                  type="button"
                  disabled={!selectedProduct.inStock}
                  onClick={() => {
                    handleAddToCart(selectedProduct);
                    setSelectedProduct(null);
                  }}
                  className="w-full py-2.5 px-4 bg-[#111827] hover:bg-black disabled:bg-neutral-200 disabled:text-neutral-400 text-white font-medium text-[13px] rounded-md transition-colors"
                >
                  Add to Bag
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={`/products/${selectedProduct.id}`}
                    className="py-2 px-3 bg-white hover:bg-[#F6F6F4] border border-[#E5E5E5] text-[#171717] text-[12px] font-medium rounded-md text-center transition-colors flex items-center justify-center gap-1.5"
                  >
                    <span>View Details</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const name = selectedProduct.name;
                      setSelectedProduct(null);
                      onAskAi?.(`Tell me about "${name}" and check if there are alternatives or better deals.`);
                    }}
                    className="py-2 px-3 bg-white hover:bg-[#F6F6F4] border border-[#E5E5E5] text-[#087F8C] text-[12px] font-medium rounded-md transition-colors"
                  >
                    Ask BuyBuddy →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Slide-Out Drawer */}
      {showFilterDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Filter Products"
        >
          <div className="fixed inset-0 bg-[#111827]/35" onClick={() => setShowFilterDrawer(false)} />
          <aside className="relative z-10 w-full max-w-xs bg-white h-full flex flex-col border-l border-[#E5E5E5] shadow-xl">
            <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
              <h3 className="font-heading text-base font-semibold text-[#171717]">Filters</h3>
              <button
                type="button"
                onClick={() => setShowFilterDrawer(false)}
                aria-label="Close filters"
                className="p-1 text-[#6B6B6B] hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div>
                <h4 className="text-[12px] font-semibold uppercase tracking-wider text-[#6B6B6B] mb-3">Price Range</h4>
                <div className="space-y-2">
                  {[
                    { id: 'all', label: 'All Prices' },
                    { id: 'under500', label: 'Under ₹500' },
                    { id: '500to1500', label: '₹500 – ₹1,500' },
                    { id: '1500to3000', label: '₹1,500 – ₹3,000' },
                    { id: 'over3000', label: 'Above ₹3,000' },
                  ].map((opt) => (
                    <label key={opt.id} className="flex items-center gap-2.5 text-[13px] text-[#171717] cursor-pointer">
                      <input
                        type="radio"
                        name="priceBucket"
                        checked={priceBucket === opt.id}
                        onChange={() => setPriceBucket(opt.id as typeof priceBucket)}
                        className="accent-[#111827]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#E5E5E5] pt-5">
                <h4 className="text-[12px] font-semibold uppercase tracking-wider text-[#6B6B6B] mb-3">Discount</h4>
                <div className="space-y-2">
                  {[
                    { val: 0, label: 'Any discount' },
                    { val: 20, label: '20% off or more' },
                    { val: 40, label: '40% off or more' },
                    { val: 60, label: '60% off or more' },
                  ].map((opt) => (
                    <label key={opt.val} className="flex items-center gap-2.5 text-[13px] text-[#171717] cursor-pointer">
                      <input
                        type="radio"
                        name="minDiscount"
                        checked={minDiscount === opt.val}
                        onChange={() => setMinDiscount(opt.val)}
                        className="accent-[#111827]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#E5E5E5] pt-5">
                <h4 className="text-[12px] font-semibold uppercase tracking-wider text-[#6B6B6B] mb-3">Availability</h4>
                <label className="flex items-center gap-2.5 text-[13px] text-[#171717] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="accent-[#111827]"
                  />
                  <span>In stock only</span>
                </label>
              </div>
            </div>

            <div className="p-5 border-t border-[#E5E5E5] flex gap-3">
              <button
                type="button"
                onClick={resetAllFilters}
                className="flex-1 py-2.5 border border-[#E5E5E5] text-[#171717] text-[13px] font-medium rounded-md hover:bg-[#F6F6F4] transition-colors"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setShowFilterDrawer(false)}
                className="flex-1 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors"
              >
                Show Results
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Container */}
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-10 py-6 md:py-8 space-y-11">
        {/* 1. Split Editorial Campaign Hero (Warm Neutral #F2F1ED, ~260-280px desktop) */}
        {!hasActiveFilters && page === 1 && (
          <section className="rounded-xl bg-[#F2F1ED] overflow-hidden grid grid-cols-1 md:grid-cols-12 items-center min-h-[250px] md:h-[275px]">
            <div className="md:col-span-6 p-7 md:p-10 lg:p-12 flex flex-col justify-center">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B6B6B] mb-2.5">
                Curated Retail &amp; AI
              </span>
              <h1 className="font-heading text-3xl md:text-[42px] font-bold tracking-[-0.03em] leading-[1.08] text-[#171717] mb-3">
                Find your next favourite.
              </h1>
              <p className="text-[14px] text-[#6B6B6B] leading-relaxed max-w-md mb-6">
                Discover everyday essentials, standout styles, and products worth buying.
              </p>
              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => catalogRef.current?.scrollIntoView({ behavior: 'smooth' })}
                  className="px-5 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors inline-flex items-center gap-2"
                >
                  <span>Shop the collection</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onAskAi?.('Recommend standout essentials under ₹2,000')}
                  className="text-[13px] font-medium text-[#171717] hover:text-[#087F8C] transition-colors inline-flex items-center gap-1"
                >
                  <span>Shop with AI</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>

            {/* Right: Real Catalogue Imagery Composition */}
            <div className="md:col-span-6 h-full bg-[#EBEAE4] p-5 md:p-7 flex items-center justify-center gap-4">
              {heroProducts.length > 0 ? (
                heroProducts.map((item, idx) => (
                  <Link
                    key={item.id}
                    href={`/products/${item.id}`}
                    onClick={() => recordRecentlyViewed(item)}
                    className={`group bg-white rounded-lg p-3 flex items-center justify-center shadow-xs hover:shadow-md transition-all ${
                      idx === 1 ? 'w-36 h-44 md:w-44 md:h-52 -mt-2' : 'w-28 h-36 md:w-36 md:h-44 mt-3 hidden sm:flex'
                    }`}
                  >
                    <ProductImage
                      product={item}
                      width={320}
                      height={320}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                    />
                  </Link>
                ))
              ) : (
                <div className="w-48 h-48 rounded-lg bg-[#F6F6F4]" />
              )}
            </div>
          </section>
        )}

        {/* 2. Shop by Category (Image-driven tiles on neutral #F6F6F4) */}
        {!hasActiveFilters && page === 1 && (
          <section aria-label="Shop by Category">
            <div className="flex items-baseline justify-between mb-5">
              <h2 className="font-heading text-[22px] md:text-[26px] font-semibold tracking-[-0.02em] text-[#171717]">
                Shop by Category
              </h2>
              <button
                type="button"
                onClick={() => catalogRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="text-[13px] font-medium text-[#6B6B6B] hover:text-[#171717] transition-colors"
              >
                View all →
              </button>
            </div>

            <div className="grid grid-cols-4 lg:grid-cols-8 gap-3 md:gap-4">
              {STORE_CATEGORIES.map((cat) => {
                const imgUrl = categoryImages[cat] || null;
                const displayName = cat === 'Bags, Wallets & Belts' ? 'Bags & Accessories' : cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onCategoryChange?.(cat)}
                    className="group flex flex-col items-center text-center focus:outline-none"
                  >
                    <div className="w-full aspect-square rounded-lg bg-[#F6F6F4] overflow-hidden flex items-center justify-center mb-2.5">
                      <ProductImage
                        product={{ name: displayName, imageUrl: imgUrl }}
                        width={240}
                        height={240}
                        className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>
                    <span className="text-[13px] font-medium text-[#171717] group-hover:text-[#087F8C] transition-colors leading-snug">
                      {displayName}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 3. Worth the Price (Redesigned Best Deals) */}
        {!hasActiveFilters && page === 1 && bestDeals.length > 0 && (
          <section aria-label="Worth the price">
            <div className="flex items-end justify-between mb-5 gap-4">
              <div>
                <h2 className="font-heading text-[22px] md:text-[26px] font-semibold tracking-[-0.02em] text-[#171717]">
                  Worth the price
                </h2>
                <p className="text-[13px] text-[#6B6B6B] mt-0.5">Exceptional finds at better prices.</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setSort('discount_desc')}
                  className="text-[13px] font-medium text-[#171717] hover:text-[#087F8C] transition-colors hidden sm:inline"
                >
                  View all →
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollDeals('left')}
                    aria-label="Scroll deals left"
                    className="w-8 h-8 rounded-full border border-[#E5E5E5] hover:border-[#171717] flex items-center justify-center text-[#171717] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollDeals('right')}
                    aria-label="Scroll deals right"
                    className="w-8 h-8 rounded-full border border-[#E5E5E5] hover:border-[#171717] flex items-center justify-center text-[#171717] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div
              ref={dealsScrollRef}
              className="flex gap-4 md:gap-5 overflow-x-auto pb-2 hide-scrollbar scroll-smooth"
            >
              {bestDeals.map((deal) => {
                const disc = getDiscountPercent(deal);
                const wished = isInWishlist(deal.id);
                return (
                  <div key={deal.id} className="w-52 sm:w-56 shrink-0 group flex flex-col">
                    <div
                      onClick={() => openQuickView(deal)}
                      className="aspect-square rounded-lg bg-[#F6F6F4] overflow-hidden relative mb-3 cursor-pointer flex items-center justify-center"
                    >
                      <button
                        type="button"
                        aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
                        onClick={(e) => handleWishlist(deal, e)}
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/85 text-[#171717] hover:text-[#B42318] z-10 transition-colors"
                      >
                        <Heart className="w-4 h-4" fill={wished ? '#B42318' : 'none'} stroke={wished ? '#B42318' : 'currentColor'} />
                      </button>
                      <ProductImage
                        product={deal}
                        width={320}
                        height={320}
                        className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>
                    {deal.category && (
                      <span className="text-[11px] text-[#6B6B6B] truncate mb-0.5">{deal.category}</span>
                    )}
                    <Link
                      href={`/products/${deal.id}`}
                      onClick={() => recordRecentlyViewed(deal)}
                      className="text-[14px] font-medium text-[#171717] hover:text-[#087F8C] line-clamp-2 leading-snug mb-1.5 transition-colors"
                    >
                      {deal.name}
                    </Link>
                    <div className="flex items-baseline gap-2 mt-auto">
                      <span className="text-[16px] font-semibold text-[#171717]">
                        ₹{deal.price.toLocaleString('en-IN')}
                      </span>
                      {deal.originalPrice && deal.originalPrice > deal.price && (
                        <span className="text-[12px] text-[#6B6B6B] line-through">
                          ₹{deal.originalPrice.toLocaleString('en-IN')}
                        </span>
                      )}
                      {disc > 0 && (
                        <span className="text-[12px] font-medium text-[#B42318]">{disc}% off</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. Recently Viewed */}
        {!hasActiveFilters && page === 1 && recentlyViewed.length > 0 && (
          <section aria-label="Recently Viewed">
            <h2 className="font-heading text-[20px] font-semibold tracking-[-0.02em] text-[#171717] mb-4">
              Recently viewed
            </h2>
            <div className="flex gap-4 overflow-x-auto pb-1 hide-scrollbar">
              {recentlyViewed.slice(0, 6).map((item) => (
                <Link
                  key={item.id}
                  href={`/products/${item.id}`}
                  className="w-44 shrink-0 group flex items-center gap-3"
                >
                  <div className="w-14 h-14 rounded-md bg-[#F6F6F4] overflow-hidden shrink-0 flex items-center justify-center">
                    <ProductImage product={item} width={120} height={120} className="w-full h-full object-contain p-1.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#171717] group-hover:text-[#087F8C] truncate">
                      {item.name}
                    </p>
                    <p className="text-[13px] font-semibold text-[#171717]">
                      ₹{item.price.toLocaleString('en-IN')}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* AI Applied Filter Banner */}
        {aiFilter && (
          <div className="flex items-center justify-between gap-4 py-3 px-4 rounded-md bg-[#F2F1ED] border border-[#E5E5E5] text-[13px]">
            <span className="text-[#171717]">
              Showing <strong className="font-semibold text-[#087F8C]">BuyBuddy AI</strong> results
              {aiFilter.label ? ` for "${aiFilter.label}"` : ''}
              {aiFilter.maxPrice ? ` under ₹${aiFilter.maxPrice.toLocaleString('en-IN')}` : ''}
            </span>
            <button
              type="button"
              onClick={onClearAiFilter}
              className="text-[12px] font-medium text-[#171717] underline underline-offset-4 hover:text-[#087F8C]"
            >
              Clear AI filter
            </button>
          </div>
        )}

        {/* 5. Main Product Discovery Toolbar + Grid */}
        <section ref={catalogRef} className="space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4 pb-3 border-b border-[#E5E5E5]">
            <div className="flex items-baseline gap-3">
              <h2 className="font-heading text-[24px] md:text-[28px] font-semibold tracking-[-0.02em] text-[#171717]">
                {activeCategory || (debouncedSearch ? `Results for "${debouncedSearch}"` : 'All Products')}
              </h2>
              <span className="text-[13px] text-[#6B6B6B]">
                {loading ? 'Loading…' : `${totalCount} items`}
              </span>
            </div>

            <div className="flex items-center gap-5 text-[13px]">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[#B42318] font-medium hover:underline underline-offset-4"
                >
                  Reset
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowFilterDrawer(true)}
                className="inline-flex items-center gap-1.5 font-medium text-[#171717] hover:text-[#087F8C] transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              </button>

              <div className="flex items-center gap-1.5">
                <span className="text-[#6B6B6B]">Sort by:</span>
                <select
                  aria-label="Sort products"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="bg-transparent font-medium text-[#171717] focus:outline-none cursor-pointer"
                >
                  <option value="relevance">Relevance</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="discount_desc">Biggest Discount</option>
                </select>
              </div>
            </div>
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className={`grid ${gridColsClass} gap-4 md:gap-6`}>
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="flex flex-col animate-pulse">
                  <div className="aspect-square rounded-lg bg-[#F6F6F4] mb-3" />
                  <div className="h-3 w-16 bg-[#F6F6F4] rounded mb-2" />
                  <div className="h-4 w-full bg-[#F6F6F4] rounded mb-1.5" />
                  <div className="h-4 w-2/3 bg-[#F6F6F4] rounded" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center">
              <Package className="w-10 h-10 text-[#6B6B6B] mb-3" strokeWidth={1.5} />
              <h3 className="font-heading text-lg font-semibold text-[#171717] mb-1">No products found</h3>
              <p className="text-[13px] text-[#6B6B6B] max-w-sm mb-5">
                Try adjusting your search terms or clearing active filters.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-5 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className={`grid ${gridColsClass} gap-x-4 gap-y-8 md:gap-x-6 md:gap-y-10`}>
              {products.map((product) => {
                const discount = getDiscountPercent(product);
                const wished = isInWishlist(product.id);
                const isAdded = justAddedId === product.id;

                return (
                  <article key={product.id} className="group flex flex-col">
                    {/* Neutral Image Container (No heavy border) */}
                    <div
                      onClick={() => openQuickView(product)}
                      className="aspect-square rounded-lg bg-[#F6F6F4] flex items-center justify-center overflow-hidden relative cursor-pointer mb-3"
                    >
                      <button
                        type="button"
                        aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
                        onClick={(e) => handleWishlist(product, e)}
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/85 text-[#171717] hover:text-[#B42318] z-10 transition-colors"
                      >
                        <Heart className="w-4 h-4" fill={wished ? '#B42318' : 'none'} stroke={wished ? '#B42318' : 'currentColor'} />
                      </button>

                      {/* Hover / Touch Actions */}
                      <div className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-150 z-10">
                        <button
                          type="button"
                          disabled={!product.inStock}
                          onClick={(e) => handleAddToCart(product, e)}
                          className={`flex-1 py-2 px-3 rounded-md text-[12px] font-medium transition-colors flex items-center justify-center gap-1.5 ${
                            isAdded
                              ? 'bg-[#15803D] text-white'
                              : 'bg-[#111827] hover:bg-black text-white disabled:bg-neutral-300 disabled:text-neutral-500'
                          }`}
                        >
                          {isAdded ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          <span>{isAdded ? 'Added' : 'Quick Add'}</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Quick view"
                          onClick={(e) => {
                            e.stopPropagation();
                            openQuickView(product);
                          }}
                          className="p-2 rounded-md bg-white/95 hover:bg-white text-[#171717] border border-[#E5E5E5] transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <ProductImage
                        product={product}
                        width={400}
                        height={400}
                        className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>

                    {/* Natural Product Metadata Below Image */}
                    {product.category && (
                      <span className="text-[12px] text-[#6B6B6B] truncate mb-0.5">
                        {product.category}
                      </span>
                    )}

                    <Link
                      href={`/products/${product.id}`}
                      onClick={() => recordRecentlyViewed(product)}
                      className="text-[14px] md:text-[15px] font-medium text-[#171717] hover:text-[#087F8C] leading-snug line-clamp-2 mb-1.5 transition-colors"
                    >
                      {product.name}
                    </Link>

                    <div className="flex items-baseline gap-2 mt-auto">
                      <span className="text-[17px] font-semibold text-[#171717]">
                        ₹{product.price.toLocaleString('en-IN')}
                      </span>
                      {product.originalPrice && product.originalPrice > product.price && (
                        <span className="text-[13px] text-[#6B6B6B] line-through">
                          ₹{product.originalPrice.toLocaleString('en-IN')}
                        </span>
                      )}
                      {discount > 0 && (
                        <span className="text-[12px] font-medium text-[#B42318]">
                          {discount}% off
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Minimal Pagination */}
          {totalPages > 1 && (
            <div className="pt-6 pb-8 flex items-center justify-center gap-2 border-t border-[#E5E5E5]">
              <button
                type="button"
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                disabled={page === 1 || loading}
                aria-label="Previous page"
                className="p-2 rounded-md border border-[#E5E5E5] hover:border-[#171717] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4 text-[#171717]" />
              </button>

              {(() => {
                const pages: (number | string)[] = [];
                if (totalPages <= 7) {
                  for (let i = 1; i <= totalPages; i++) pages.push(i);
                } else {
                  pages.push(1);
                  let start = Math.max(2, page - 1);
                  let end = Math.min(totalPages - 1, page + 1);
                  if (page <= 3) end = 4;
                  if (page >= totalPages - 2) start = totalPages - 3;
                  if (start > 2) pages.push('...');
                  for (let i = start; i <= end; i++) pages.push(i);
                  if (end < totalPages - 1) pages.push('...');
                  pages.push(totalPages);
                }
                return pages.map((p, index) =>
                  p === '...' ? (
                    <span key={`ellipsis-${index}`} className="px-2 text-[13px] text-[#6B6B6B]">
                      ...
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setPage(p as number);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      disabled={loading}
                      className={`w-8 h-8 rounded-md text-[13px] font-medium transition-colors ${
                        page === p
                          ? 'bg-[#111827] text-white'
                          : 'text-[#6B6B6B] hover:text-[#171717] hover:bg-[#F6F6F4]'
                      }`}
                    >
                      {p}
                    </button>
                  )
                );
              })()}

              <button
                type="button"
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                disabled={page === totalPages || loading}
                aria-label="Next page"
                className="p-2 rounded-md border border-[#E5E5E5] hover:border-[#171717] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="h-4 w-4 text-[#171717]" />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
