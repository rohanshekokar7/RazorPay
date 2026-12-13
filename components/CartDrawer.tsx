'use client';

import React from 'react';
import Link from 'next/link';
import { X, ShoppingBag, Trash2, Plus, Minus, ArrowRight, ShieldCheck } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { ProductImage } from '@/components/ProductImage';

export function CartDrawer() {
  const {
    cart,
    isCartOpen,
    closeCart,
    removeFromCart,
    updateQuantity,
    cartTotal,
    cartOriginalTotal,
  } = useCart();

  if (!isCartOpen) return null;

  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const savings = Math.max(0, cartOriginalTotal - cartTotal);
  const deliveryFee = cartTotal >= 499 || cartTotal === 0 ? 0 : 49;
  const finalTotal = cartTotal + deliveryFee;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Cart">
      <div
        className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-[2px] transition-opacity"
        onClick={closeCart}
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-[#E2E8F0]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0891B2]/10 flex items-center justify-center text-[#0891B2]">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1E293B] leading-tight">Your Cart</h2>
              <p className="text-xs text-[#64748B]">{itemCount} {itemCount === 1 ? 'item' : 'items'}</p>
            </div>
          </div>
          <button
            onClick={closeCart}
            aria-label="Close cart"
            className="p-2 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-[#F8FAFC] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] mb-4">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <h3 className="text-base font-semibold text-[#1E293B] mb-1">Your cart is empty</h3>
              <p className="text-sm text-[#64748B] max-w-xs mb-6">
                Explore the catalog or ask BuyBuddy Assistant to help you find products.
              </p>
              <button
                onClick={closeCart}
                className="px-5 py-2.5 bg-[#111827] hover:bg-black text-white text-sm font-medium rounded-md transition-colors"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 p-3.5 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-slate-300 transition-colors"
              >
                <Link
                  href={`/products/${item.id}`}
                  onClick={closeCart}
                  className="w-20 h-20 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] overflow-hidden shrink-0 flex items-center justify-center"
                >
                  <ProductImage
                    product={item}
                    width={160}
                    height={160}
                    className="w-full h-full object-contain p-1.5"
                  />
                </Link>

                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/products/${item.id}`}
                      onClick={closeCart}
                      className="text-sm font-semibold text-[#1E293B] hover:text-[#0891B2] line-clamp-2 leading-snug transition-colors"
                    >
                      {item.name}
                    </Link>
                    <button
                      onClick={() => removeFromCart(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="p-1 text-[#64748B] hover:text-[#DC2626] transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {item.category && (
                    <span className="text-[11px] text-[#64748B] mt-0.5">{item.category}</span>
                  )}

                  <div className="mt-auto pt-2 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#E2E8F0] rounded-lg bg-[#F8FAFC]">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 text-[#1E293B] hover:text-[#0891B2] transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold text-[#1E293B]">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="p-1.5 text-[#1E293B] hover:text-[#0891B2] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-bold text-[#1E293B]">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                      {item.originalPrice && item.originalPrice > item.price && (
                        <span className="block text-[11px] text-[#64748B] line-through">
                          ₹{(item.originalPrice * item.quantity).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Summary */}
        {cart.length > 0 && (
          <div className="p-6 border-t border-[#E2E8F0] bg-[#F8FAFC] space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#64748B]">
                <span>Subtotal</span>
                <span className="font-medium text-[#1E293B]">₹{cartTotal.toLocaleString('en-IN')}</span>
              </div>
              {savings > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>Discount Savings</span>
                  <span className="font-semibold">-₹{savings.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-[#64748B]">
                <span>Delivery</span>
                <span className={deliveryFee === 0 ? 'text-[#16A34A] font-medium' : 'text-[#1E293B] font-medium'}>
                  {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] flex justify-between items-baseline">
                <span className="text-base font-bold text-[#1E293B]">Total</span>
                <span className="text-xl font-bold text-[#1E293B]">₹{finalTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Link
                href="/checkout"
                onClick={closeCart}
                className="w-full py-3 px-4 bg-[#111827] hover:bg-black text-white font-medium text-sm rounded-md transition-colors flex items-center justify-center gap-2"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/cart"
                onClick={closeCart}
                className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 text-[#1E293B] border border-[#E2E8F0] font-medium text-sm rounded-xl transition-colors text-center"
              >
                View Full Cart
              </Link>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-xs text-[#64748B]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
              <span>Secured by Razorpay</span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
