'use client';

import { useState, useEffect } from 'react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Script from 'next/script';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ProductImage } from '@/components/ProductImage';
import { MapPin, ShieldCheck, Lock } from 'lucide-react';

export default function CheckoutPage() {
  const { cart, cartTotal, clearCart } = useCart();
  const { showToast } = useToast();
  const router = useRouter();

  const [isProcessing, setIsProcessing] = useState(false);
  const [address, setAddress] = useState({
    name: 'Admin User',
    phone: '+91 9876543210',
    street: '42 Residency Road',
    city: 'Mumbai',
    state: 'MH',
    zip: '400001',
  });
  const [isEditingAddress, setIsEditingAddress] = useState(false);

  useEffect(() => {
    document.title = 'Checkout | BuyBuddy AI';
  }, []);

  const deliveryFee = cartTotal >= 499 || cartTotal === 0 ? 0 : 49;
  const finalTotal = cartTotal + deliveryFee;

  const handlePlaceOrder = async () => {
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
            showToast('Payment verified! Order confirmed.', 'success');
            clearCart();
            router.push('/orders');
          } catch {
            showToast('Payment succeeded, but order recording failed.', 'error');
          }
        },
        prefill: {
          name: address.name,
          contact: address.phone,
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

  if (cart.length === 0 && !isProcessing) {
    return (
      <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <h1 className="font-heading text-2xl font-bold text-[#171717] mb-2">Your bag is empty</h1>
          <p className="text-[13px] text-[#6B6B6B] mb-6">
            Looks like you haven&apos;t added anything to your bag yet.
          </p>
          <Link
            href="/"
            className="px-6 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors"
          >
            Return to Shop
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />
      <Navbar />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 py-10">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4 mb-8">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#171717]">
            Checkout
          </h1>
          <span className="inline-flex items-center gap-1.5 text-[12px] text-[#6B6B6B]">
            <Lock className="w-3.5 h-3.5 text-[#15803D]" />
            <span>Secure Checkout</span>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column */}
          <div className="lg:col-span-8 space-y-8">
            {/* Delivery Address */}
            <section className="border-b border-[#E5E5E5] pb-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading text-lg font-semibold text-[#171717] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#087F8C]" />
                  <span>Delivery Address</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setIsEditingAddress((v) => !v)}
                  className="text-[13px] font-medium text-[#087F8C] hover:underline"
                >
                  {isEditingAddress ? 'Done' : 'Edit'}
                </button>
              </div>

              {isEditingAddress ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                  <input
                    type="text"
                    value={address.name}
                    onChange={(e) => setAddress({ ...address, name: e.target.value })}
                    placeholder="Full name"
                    className="h-11 px-3.5 border border-[#E5E5E5] focus:border-[#171717] rounded-md focus:outline-none"
                  />
                  <input
                    type="text"
                    value={address.phone}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                    placeholder="Phone"
                    className="h-11 px-3.5 border border-[#E5E5E5] focus:border-[#171717] rounded-md focus:outline-none"
                  />
                  <input
                    type="text"
                    value={address.street}
                    onChange={(e) => setAddress({ ...address, street: e.target.value })}
                    placeholder="Street address"
                    className="h-11 px-3.5 border border-[#E5E5E5] focus:border-[#171717] rounded-md sm:col-span-2 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    placeholder="City"
                    className="h-11 px-3.5 border border-[#E5E5E5] focus:border-[#171717] rounded-md focus:outline-none"
                  />
                  <input
                    type="text"
                    value={address.zip}
                    onChange={(e) => setAddress({ ...address, zip: e.target.value })}
                    placeholder="PIN code"
                    className="h-11 px-3.5 border border-[#E5E5E5] focus:border-[#171717] rounded-md focus:outline-none"
                  />
                </div>
              ) : (
                <div className="text-[13px] text-[#6B6B6B] space-y-0.5">
                  <p className="font-medium text-[#171717]">{address.name}</p>
                  <p>{address.street}</p>
                  <p>{address.city}, {address.state} {address.zip}</p>
                  <p>{address.phone}</p>
                </div>
              )}
            </section>

            {/* Items Review */}
            <section className="space-y-4">
              <h2 className="font-heading text-lg font-semibold text-[#171717]">
                Order Items ({cart.reduce((s, i) => s + i.quantity, 0)})
              </h2>
              <div className="divide-y divide-[#E5E5E5] border-y border-[#E5E5E5]">
                {cart.map((item) => (
                  <div key={item.id} className="py-4 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-md bg-[#F6F6F4] p-1.5 shrink-0 flex items-center justify-center">
                      <ProductImage product={item} width={120} height={120} className="w-full h-full object-contain" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-medium text-[#171717] truncate">{item.name}</p>
                      <p className="text-[12px] text-[#6B6B6B]">Qty: {item.quantity}</p>
                    </div>
                    <span className="text-[14px] font-semibold text-[#171717]">
                      ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Summary */}
          <aside className="lg:col-span-4 bg-[#F6F6F4] rounded-lg p-6 space-y-5 sticky top-24">
            <h2 className="font-heading text-lg font-semibold text-[#171717]">Payment Summary</h2>

            <div className="space-y-2.5 text-[13px]">
              <div className="flex justify-between text-[#6B6B6B]">
                <span>Subtotal</span>
                <span className="text-[#171717] font-medium">₹{cartTotal.toLocaleString('en-IN')}</span>
              </div>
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

            <button
              type="button"
              onClick={handlePlaceOrder}
              disabled={isProcessing}
              className="w-full py-3 px-4 bg-[#111827] hover:bg-black text-white text-[14px] font-medium rounded-md transition-colors disabled:opacity-60"
            >
              {isProcessing ? 'Processing…' : `Pay ₹${finalTotal.toLocaleString('en-IN')}`}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[12px] text-[#6B6B6B]">
              <ShieldCheck className="w-4 h-4 text-[#15803D]" />
              <span>UPI, Cards &amp; NetBanking via Razorpay</span>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
