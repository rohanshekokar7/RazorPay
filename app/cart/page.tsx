'use client';

import { useState, useEffect } from 'react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ProductImage } from '@/components/ProductImage';
import Link from 'next/link';
import Script from 'next/script';
import { Trash2, Plus, Minus, ShoppingBag, ShieldCheck, ArrowRight } from 'lucide-react';

export default function CartPage() {
  const { cart, removeFromCart, updateQuantity, clearCart, cartTotal, cartOriginalTotal } = useCart();
  const { showToast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    document.title = 'Shopping Cart | BuyBuddy AI';
  }, []);

  const itemCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const savings = Math.max(0, cartOriginalTotal - cartTotal);
  const deliveryFee = cartTotal >= 499 || cartTotal === 0 ? 0 : 49;
  const finalTotal = cartTotal + deliveryFee;

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setIsProcessing(true);

    try {
      const res = await fetch('/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: finalTotal,
          line_items: cart.map((i) => ({ id: i.id, quantity: i.quantity, offerId: i.offerId })),
        }),
      });

      const order = await res.json();
      if (!res.ok || order.error) {
        showToast(order.error || 'Error creating order.', 'error');
        setIsProcessing(false);
        return;
      }

      const rzpKey = order.key || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (!rzpKey || !window.Razorpay) {
        showToast('Razorpay checkout is not ready. Please check your configuration.', 'error');
        setIsProcessing(false);
        return;
      }

      const options = {
        key: rzpKey,
        amount: order.amount,
        currency: order.currency,
        name: 'BuyBuddy AI',
        description: 'Order Checkout',
        order_id: order.id,
        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_order_id?: string;
          razorpay_signature?: string;
        }) {
          try {
            const verifyRes = await fetch('/api/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id || order.id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                line_items: cart.map((i) => ({ id: i.id, quantity: i.quantity, offerId: i.offerId })),
              }),
            });
            if (!verifyRes.ok) {
              const err = await verifyRes.json().catch(() => ({}));
              showToast(err.error || 'Payment verification failed.', 'error');
              return;
            }
            showToast(`Payment verified! Order placed.`, 'success');
            clearCart();
          } catch {
            showToast('Payment succeeded, but order recording failed.', 'error');
          }
        },
        prefill: {
          name: typeof window !== 'undefined' ? localStorage.getItem('userName') || '' : '',
        },
        theme: { color: '#111827' },
      };

      const rzp1 = new window.Razorpay(options);
      rzp1.on('payment.failed', function (response: { error?: { description?: string } }) {
        showToast(response.error?.description || 'Payment failed.', 'error');
      });
      rzp1.open();
    } catch {
      showToast('Failed to initialize payment.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />
      <Navbar />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 py-10">
        <div className="flex items-baseline justify-between mb-8 border-b border-[#E5E5E5] pb-4">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#171717]">
            Shopping Bag
          </h1>
          <span className="text-[13px] text-[#6B6B6B]">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </span>
        </div>

        {cart.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center">
            <ShoppingBag className="w-10 h-10 text-[#6B6B6B] mb-3" strokeWidth={1.5} />
            <h2 className="font-heading text-lg font-semibold text-[#171717] mb-1">
              Your shopping bag is empty
            </h2>
            <p className="text-[13px] text-[#6B6B6B] max-w-sm mb-6">
              Add items from the store or ask BuyBuddy Assistant to find products for you.
            </p>
            <Link
              href="/"
              className="px-6 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors"
            >
              Continue Shopping
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Cart Items */}
            <div className="lg:col-span-8 divide-y divide-[#E5E5E5] border-y border-[#E5E5E5]">
              {cart.map((item) => (
                <div key={item.id} className="py-6 flex gap-5">
                  <Link
                    href={`/products/${item.id}`}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-md bg-[#F6F6F4] p-2 shrink-0 flex items-center justify-center"
                  >
                    <ProductImage
                      product={item}
                      width={220}
                      height={220}
                      className="w-full h-full object-contain"
                    />
                  </Link>

                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        {item.category && (
                          <span className="text-[11px] text-[#6B6B6B] block mb-0.5">{item.category}</span>
                        )}
                        <Link
                          href={`/products/${item.id}`}
                          className="text-[15px] font-medium text-[#171717] hover:text-[#087F8C] transition-colors line-clamp-2"
                        >
                          {item.name}
                        </Link>
                      </div>
                      <span className="text-[16px] font-semibold text-[#171717] shrink-0">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="mt-auto pt-4 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#E5E5E5] rounded-md">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-[#171717] hover:bg-[#F6F6F4] transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-[13px] font-medium text-[#171717]">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-[#171717] hover:bg-[#F6F6F4] transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="inline-flex items-center gap-1 text-[12px] text-[#6B6B6B] hover:text-[#B42318] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Summary */}
            <aside className="lg:col-span-4 bg-[#F6F6F4] rounded-lg p-6 space-y-5 sticky top-24">
              <h2 className="font-heading text-lg font-semibold text-[#171717]">Order Summary</h2>

              <div className="space-y-2.5 text-[13px]">
                <div className="flex justify-between text-[#6B6B6B]">
                  <span>Subtotal</span>
                  <span className="text-[#171717] font-medium">₹{cartTotal.toLocaleString('en-IN')}</span>
                </div>
                {savings > 0 && (
                  <div className="flex justify-between text-[#15803D]">
                    <span>Savings</span>
                    <span className="font-medium">-₹{savings.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#6B6B6B]">
                  <span>Delivery</span>
                  <span className={deliveryFee === 0 ? 'text-[#15803D] font-medium' : 'text-[#171717] font-medium'}>
                    {deliveryFee === 0 ? 'Free' : `₹${deliveryFee}`}
                  </span>
                </div>
                <div className="pt-3 border-t border-[#E5E5E5] flex justify-between items-baseline">
                  <span className="text-[15px] font-semibold text-[#171717]">Total</span>
                  <span className="text-xl font-bold text-[#171717]">₹{finalTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <Link
                  href="/checkout"
                  className="w-full py-3 px-4 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors flex items-center justify-center gap-2"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={isProcessing}
                  className="w-full py-2.5 px-4 bg-white hover:bg-[#F2F1ED] border border-[#E5E5E5] text-[#171717] text-[13px] font-medium rounded-md transition-colors disabled:opacity-60"
                >
                  {isProcessing ? 'Preparing Razorpay…' : 'Instant Pay with Razorpay'}
                </button>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[12px] text-[#6B6B6B]">
                <ShieldCheck className="w-4 h-4 text-[#15803D]" />
                <span>Secured by Razorpay</span>
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
