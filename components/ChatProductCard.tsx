'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Plus } from 'lucide-react';
import { ProductImage } from '@/components/ProductImage';
import { useCart, type Product } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';

export function ChatProductCard({ product }: { product: Product }) {
  const { addToCart, recordRecentlyViewed } = useCart();
  const { showToast } = useToast();
  const [justAdded, setJustAdded] = useState(false);

  const discount =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  const handleAdd = () => {
    addToCart({ ...product, description: product.description || '' }, 1);
    setJustAdded(true);
    showToast(`Added "${product.name.slice(0, 30)}${product.name.length > 30 ? '…' : ''}" to bag`, 'success');
    setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <div className="flex items-center gap-3 p-3 rounded-[9px] bg-[#FFFFFF] border border-[#E5E5E5] hover:border-[#171717]/40 transition-colors">
      <Link
        href={`/products/${product.id}`}
        onClick={() => recordRecentlyViewed(product)}
        className="w-24 h-24 rounded-md bg-[#F6F6F4] shrink-0 overflow-hidden flex items-center justify-center"
      >
        <ProductImage
          product={product}
          width={200}
          height={200}
          className="w-full h-full object-contain p-2"
        />
      </Link>

      <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[96px]">
        <div>
          <Link
            href={`/products/${product.id}`}
            onClick={() => recordRecentlyViewed(product)}
            className="text-[13px] font-medium text-[#171717] hover:text-[#087F8C] line-clamp-2 leading-snug transition-colors"
          >
            {product.name}
          </Link>

          <div className="flex items-baseline gap-2 mt-1.5 flex-wrap">
            <span className="text-[15px] font-semibold text-[#171717]">
              ₹{product.price.toLocaleString('en-IN')}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-[12px] text-[#6B6B6B] line-through">
                ₹{product.originalPrice.toLocaleString('en-IN')}
              </span>
            )}
            {discount > 0 && (
              <span className="text-[11px] font-medium text-[#B42318]">{discount}% off</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            disabled={!product.inStock}
            onClick={handleAdd}
            className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors inline-flex items-center gap-1 ${
              justAdded
                ? 'bg-[#15803D] text-white'
                : 'bg-[#111827] hover:bg-black text-white disabled:bg-neutral-200 disabled:text-neutral-400'
            }`}
          >
            {justAdded ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{justAdded ? 'Added' : 'Add to Cart'}</span>
          </button>

          <Link
            href={`/products/${product.id}`}
            onClick={() => recordRecentlyViewed(product)}
            className="px-2.5 py-1.5 rounded-md border border-[#E5E5E5] hover:border-[#171717] text-[12px] font-medium text-[#171717] transition-colors"
          >
            View Product
          </Link>
        </div>
      </div>
    </div>
  );
}
