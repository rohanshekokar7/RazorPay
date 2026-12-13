'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Heart,
  ShoppingCart,
  Sparkles,
  ArrowLeft,
  ShieldCheck,
  Truck,
  Check,
  Plus,
  Minus,
  Zap,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ProductImage } from '@/components/ProductImage';
import { useCart, type Product } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useToast } from '@/context/ToastContext';

interface ProductDetailClientProps {
  product: Product;
  similarProducts: Product[];
  accessoryProduct: Product | null;
}

export function ProductDetailClient({
  product,
  similarProducts,
  accessoryProduct,
}: ProductDetailClientProps) {
  const { addToCart, recordRecentlyViewed } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { showToast } = useToast();
  const router = useRouter();

  const [quantity, setQuantity] = useState(1);
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    recordRecentlyViewed(product);
  }, [product, recordRecentlyViewed]);

  const discount =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  const wished = isInWishlist(product.id);

  const handleAddToCart = () => {
    addToCart(product, quantity);
    showToast(`Added ${quantity} × "${product.name.slice(0, 30)}" to cart`, 'success');
  };

  const handleBuyNow = () => {
    addToCart(product, quantity);
    router.push('/checkout');
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
      <Navbar />

      <main className="max-w-7xl w-full mx-auto px-4 lg:px-6 py-6 space-y-8 flex-1">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <Link href="/" className="inline-flex items-center gap-1 hover:text-[#0891B2] font-medium">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Store</span>
          </Link>
          {product.category && (
            <>
              <span>/</span>
              <Link
                href={`/?c=${encodeURIComponent(product.category)}`}
                className="hover:text-[#0891B2] font-medium"
              >
                {product.category}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="text-[#1E293B] font-medium truncate max-w-xs">{product.name}</span>
        </div>

        {/* Product Hero Card */}
        <section className="bg-white rounded-2xl border border-[#E2E8F0] p-6 lg:p-8 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Image Gallery */}
          <div className="lg:col-span-6 space-y-3">
            <div
              onClick={() => setIsZoomed((z) => !z)}
              className="aspect-square rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center overflow-hidden relative cursor-zoom-in"
            >
              {discount > 0 && (
                <span className="absolute top-4 left-4 px-3 py-1 rounded-lg bg-[#16A34A] text-white text-xs font-bold z-10">
                  {discount}% OFF
                </span>
              )}
              <ProductImage
                product={product}
                width={800}
                height={800}
                className={`w-full h-full object-contain p-6 transition-transform duration-300 ${
                  isZoomed ? 'scale-125 cursor-zoom-out' : 'hover:scale-105'
                }`}
              />
            </div>
            <p className="text-xs text-[#64748B] text-center">Click image to {isZoomed ? 'reset zoom' : 'zoom in'}</p>
          </div>

          {/* Right: Details & Actions */}
          <div className="lg:col-span-6 flex flex-col">
            {product.category && (
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0891B2] mb-2">
                {product.category}
              </span>
            )}

            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#1E293B] leading-tight mb-4">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 mb-2">
              <span className="text-3xl font-bold text-[#1E293B]">
                ₹{product.price.toLocaleString('en-IN')}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <>
                  <span className="text-lg text-[#64748B] line-through">
                    ₹{product.originalPrice.toLocaleString('en-IN')}
                  </span>
                  <span className="text-sm font-semibold text-[#16A34A]">
                    Save ₹{(product.originalPrice - product.price).toLocaleString('en-IN')}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-4 text-xs font-medium mb-6">
              <span className={product.inStock ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                {product.inStock ? '● In Stock — Ships within 24 hours' : '● Currently Out of Stock'}
              </span>
              <span className="text-[#64748B] flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-[#0891B2]" />
                {product.price >= 499 ? 'Free Delivery' : '₹49 Delivery (Free over ₹499)'}
              </span>
            </div>

            {/* AI Product Summary (derived from real product attributes) */}
            <div className="mb-6 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0891B2] mb-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Product Summary</span>
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">
                {product.category ? `Listed under ${product.category}. ` : ''}
                Priced at ₹{product.price.toLocaleString('en-IN')}
                {discount > 0 ? ` (${discount}% below retail ₹${product.originalPrice?.toLocaleString('en-IN')})` : ''}.{' '}
                {product.inStock
                  ? 'Available for immediate checkout or autonomous agent purchase.'
                  : 'Currently out of stock.'}
              </p>
            </div>

            {/* Quantity & CTAs */}
            <div className="space-y-3 mb-6">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">Qty</span>
                <div className="inline-flex items-center border border-[#E2E8F0] rounded-xl bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2 text-[#1E293B] hover:text-[#0891B2]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 text-sm font-semibold text-[#1E293B]">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="Increase quantity"
                    className="p-2 text-[#1E293B] hover:text-[#0891B2]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={handleAddToCart}
                  className="py-3 px-5 bg-[#111827] hover:bg-black disabled:bg-neutral-200 disabled:text-neutral-400 text-white font-medium text-sm rounded-md transition-colors flex items-center justify-center gap-2"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Add to Bag</span>
                </button>
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={handleBuyNow}
                  className="py-3 px-5 bg-white hover:bg-[#F6F6F4] border border-[#E5E5E5] disabled:bg-neutral-100 disabled:text-neutral-400 text-[#171717] font-medium text-sm rounded-md transition-colors flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4 text-[#087F8C]" />
                  <span>Buy Now</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const added = toggleWishlist(product);
                    showToast(added ? 'Saved to wishlist' : 'Removed from wishlist', 'info');
                  }}
                  className={`py-2.5 px-4 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-center gap-2 ${
                    wished
                      ? 'bg-rose-50 border-rose-200 text-rose-600'
                      : 'bg-white border-[#E2E8F0] hover:border-[#0891B2] text-[#1E293B]'
                  }`}
                >
                  <Heart className="w-4 h-4" fill={wished ? 'currentColor' : 'none'} />
                  <span>{wished ? 'Saved in Wishlist' : 'Add to Wishlist'}</span>
                </button>

                <Link
                  href={`/?ask=${encodeURIComponent(`Tell me more about "${product.name}" (₹${product.price}) and check if I can get a deal or bundle.`)}`}
                  className="py-2.5 px-4 rounded-xl bg-[#0891B2]/10 hover:bg-[#0891B2]/15 text-[#0891B2] text-xs font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Ask AI About This Product</span>
                </Link>
              </div>
            </div>

            {/* Description */}
            <div className="pt-5 border-t border-[#E2E8F0] space-y-2">
              <h2 className="text-sm font-bold text-[#1E293B]">Product Description</h2>
              <p className="text-sm text-[#64748B] leading-relaxed whitespace-pre-line">
                {product.description || 'No detailed description provided.'}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center gap-2 text-xs text-[#64748B]">
              <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
              <span>Secure Razorpay payments · 7-day easy returns</span>
            </div>
          </div>
        </section>

        {/* Frequently Bought Together (when accessoryId exists in DB) */}
        {accessoryProduct && (
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-xs">
            <h2 className="font-heading text-lg font-bold text-[#1E293B] mb-4">Frequently Bought Together</h2>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-16 h-16 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-1.5 shrink-0">
                  <ProductImage product={product} width={120} height={120} className="w-full h-full object-contain" />
                </div>
                <span className="text-lg font-bold text-[#64748B]">+</span>
                <Link
                  href={`/products/${accessoryProduct.id}`}
                  className="w-16 h-16 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-1.5 shrink-0"
                >
                  <ProductImage product={accessoryProduct} width={120} height={120} className="w-full h-full object-contain" />
                </Link>
                <div className="min-w-0">
                  <Link href={`/products/${accessoryProduct.id}`} className="text-sm font-semibold text-[#1E293B] hover:text-[#0891B2] line-clamp-1">
                    {accessoryProduct.name}
                  </Link>
                  <p className="text-xs text-[#64748B]">₹{accessoryProduct.price.toLocaleString('en-IN')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  addToCart(product, 1);
                  addToCart(accessoryProduct, 1);
                  showToast('Added bundle to cart!', 'success');
                }}
                className="px-5 py-2.5 bg-[#0891B2] hover:bg-[#0E7490] text-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 shrink-0"
              >
                <Check className="w-4 h-4" />
                <span>Add Both (₹{(product.price + accessoryProduct.price).toLocaleString('en-IN')})</span>
              </button>
            </div>
          </section>
        )}

        {/* Similar Products */}
        {similarProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-heading text-xl font-bold text-[#1E293B]">Similar Products</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {similarProducts.map((sim) => (
                <Link
                  key={sim.id}
                  href={`/products/${sim.id}`}
                  className="group bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#0891B2]/50 hover:shadow-md p-3 flex flex-col transition-all"
                >
                  <div className="aspect-[4/3] rounded-xl bg-[#F8FAFC] overflow-hidden mb-3 flex items-center justify-center">
                    <ProductImage
                      product={sim}
                      width={300}
                      height={225}
                      className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <h3 className="text-sm font-semibold text-[#1E293B] line-clamp-2 mb-2 group-hover:text-[#0891B2]">
                    {sim.name}
                  </h3>
                  <span className="mt-auto text-base font-bold text-[#1E293B]">
                    ₹{sim.price.toLocaleString('en-IN')}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
