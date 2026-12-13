'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Heart, ShoppingBag, Trash2, ArrowLeft } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ProductImage } from '@/components/ProductImage';
import { useWishlist } from '@/context/WishlistContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';

export default function WishlistPage() {
  const { wishlist, removeFromWishlist } = useWishlist();
  const { addToCart, openCart } = useCart();
  const { showToast } = useToast();

  useEffect(() => {
    document.title = 'Wishlist | BuyBuddy AI';
  }, []);

  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
      <Navbar />

      <main className="max-w-6xl w-full mx-auto px-4 md:px-6 py-10 flex-1 space-y-8">
        <div className="border-b border-[#E5E5E5] pb-4 flex items-baseline justify-between">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6B6B6B] hover:text-[#171717] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Store</span>
            </Link>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#171717]">
              Wishlist
            </h1>
          </div>
          <span className="text-[13px] text-[#6B6B6B]">{wishlist.length} saved</span>
        </div>

        {wishlist.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center">
            <Heart className="w-10 h-10 text-[#6B6B6B] mb-3" strokeWidth={1.5} />
            <h2 className="font-heading text-lg font-semibold text-[#171717] mb-1">Your wishlist is empty</h2>
            <p className="text-[13px] text-[#6B6B6B] max-w-sm mb-6">
              Save items you like by clicking the heart icon on any product.
            </p>
            <Link
              href="/"
              className="px-6 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {wishlist.map((product) => (
              <div key={product.id} className="group flex flex-col">
                <Link
                  href={`/products/${product.id}`}
                  className="aspect-square rounded-lg bg-[#F6F6F4] overflow-hidden mb-3 flex items-center justify-center"
                >
                  <ProductImage
                    product={product}
                    width={360}
                    height={360}
                    className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-200"
                  />
                </Link>

                {product.category && (
                  <span className="text-[11px] text-[#6B6B6B] mb-0.5 truncate">{product.category}</span>
                )}

                <Link
                  href={`/products/${product.id}`}
                  className="text-[14px] font-medium text-[#171717] hover:text-[#087F8C] line-clamp-2 mb-1.5"
                >
                  {product.name}
                </Link>

                <div className="mt-auto pt-2 space-y-3">
                  <span className="block text-[16px] font-semibold text-[#171717]">
                    ₹{product.price.toLocaleString('en-IN')}
                  </span>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(product, 1);
                        removeFromWishlist(product.id);
                        showToast('Moved to bag', 'success');
                        openCart();
                      }}
                      className="flex-1 py-2 px-3 bg-[#111827] hover:bg-black text-white text-[12px] font-medium rounded-md transition-colors flex items-center justify-center gap-1.5"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Move to Bag</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${product.name} from wishlist`}
                      onClick={() => {
                        removeFromWishlist(product.id);
                        showToast('Removed from wishlist', 'info');
                      }}
                      className="p-2 border border-[#E5E5E5] hover:border-[#B42318] text-[#6B6B6B] hover:text-[#B42318] rounded-md transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
