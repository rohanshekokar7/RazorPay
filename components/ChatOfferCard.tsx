'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Loader2 } from 'lucide-react';
import { ProductImage } from '@/components/ProductImage';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import type { CustomerFacingOffer } from '@/lib/offerService';

interface ChatOfferCardProps {
  offer: CustomerFacingOffer;
  onCounteroffer?: (prompt: string) => void;
}

export function ChatOfferCard({ offer, onCounteroffer }: ChatOfferCardProps) {
  const { addToCart, openCart } = useCart();
  const { showToast } = useToast();
  const [isAccepting, setIsAccepting] = useState(false);
  const [isAccepted, setIsAccepted] = useState(offer.status === 'ACCEPTED');

  const handleAcceptOffer = async () => {
    if (isAccepting || isAccepted) return;
    setIsAccepting(true);
    try {
      const res = await fetch(`/api/offers/${offer.offerId}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: offer.quantity }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not apply offer.', 'error');
        return;
      }

      const verified = data.offer;
      addToCart(
        {
          id: verified.productId,
          name: verified.productName,
          price: verified.currentSellingPrice,
          originalPrice: verified.currentSellingPrice,
          description: verified.description || '',
          inStock: true,
          imageUrl: verified.productImageUrl,
          category: verified.category,
        },
        verified.quantity,
        {
          offerId: verified.offerId,
          negotiatedUnitPrice: verified.finalUnitPrice,
          approvedDiscountPct: verified.approvedDiscountPct,
        }
      );

      setIsAccepted(true);
      showToast(`Offer applied! Saved ₹${verified.discountAmount.toLocaleString('en-IN')}`, 'success');
      openCart();
    } catch {
      showToast('Failed to accept offer.', 'error');
    } finally {
      setIsAccepting(false);
    }
  };

  return (
    <div className="p-3.5 rounded-[9px] bg-[#FFFFFF] border border-[#E5E5E5] space-y-3">
      <div className="flex items-center gap-3">
        <Link
          href={`/products/${offer.productId}`}
          className="w-20 h-20 rounded-md bg-[#F6F6F4] shrink-0 overflow-hidden flex items-center justify-center"
        >
          <ProductImage
            product={{ name: offer.productName, imageUrl: offer.productImageUrl }}
            width={160}
            height={160}
            className="w-full h-full object-contain p-1.5"
          />
        </Link>

        <div className="flex-1 min-w-0">
          <Link
            href={`/products/${offer.productId}`}
            className="text-[13px] font-medium text-[#171717] hover:text-[#087F8C] line-clamp-2 leading-snug"
          >
            {offer.productName}
          </Link>
          <p className="text-[12px] text-[#6B6B6B] mt-0.5">Qty: {offer.quantity}</p>

          <div className="flex items-baseline gap-2 mt-1 flex-wrap">
            <span className="text-[15px] font-semibold text-[#171717]">
              ₹{offer.finalOrderAmount.toLocaleString('en-IN')}
            </span>
            <span className="text-[12px] text-[#6B6B6B] line-through">
              ₹{(offer.currentSellingPrice * offer.quantity).toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] font-medium text-[#087F8C]">
              {offer.approvedDiscountPct}% off
            </span>
          </div>
          <p className="text-[11px] text-[#15803D] font-medium mt-0.5">
            You save ₹{offer.discountAmount.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1 border-t border-[#E5E5E5]">
        <button
          type="button"
          onClick={handleAcceptOffer}
          disabled={isAccepting || isAccepted}
          className={`flex-1 py-2 px-3 rounded-md text-[12px] font-medium transition-colors inline-flex items-center justify-center gap-1.5 ${
            isAccepted
              ? 'bg-[#15803D] text-white'
              : 'bg-[#111827] hover:bg-black text-white disabled:opacity-60'
          }`}
        >
          {isAccepting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : isAccepted ? (
            <Check className="w-3.5 h-3.5" />
          ) : null}
          <span>{isAccepted ? 'Offer Applied' : 'Accept Offer'}</span>
        </button>

        {!isAccepted && !offer.isFinalOffer && onCounteroffer && (
          <button
            type="button"
            onClick={() => onCounteroffer(`Can you do a slightly better price on ${offer.productName}?`)}
            className="py-2 px-3 rounded-md border border-[#E5E5E5] hover:border-[#171717] text-[12px] font-medium text-[#171717] transition-colors"
          >
            Counteroffer
          </button>
        )}
      </div>
    </div>
  );
}
