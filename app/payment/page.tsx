'use client';

import { useEffect } from 'react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Script from 'next/script';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ProductImage } from '@/components/ProductImage';
import { ShieldCheck } from 'lucide-react';

export default function PaymentPage() {
  const { cart, cartTotal, clearCart } = useCart();
  const { showToast } = useToast();
  const router = useRouter();

  useEffect(() => {
    document.title = 'Payment | BuyBuddy AI';
  }, []);

  const deliveryCharges = cartTotal > 499 || cartTotal === 0 ? 0 : 49;
  const finalTotal = cartTotal + deliveryCharges;

  const handlePayNow = async () => {
    if (cart.length === 0) return;

    try {
      const res = await fetch('/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: finalTotal }),
      });
      const order = await res.json();

      if (!res.ok || order.error) {
        showToast(order.error || 'Failed to create order.', 'error');
        return;
      }

      const rzpKey = order.key || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (!rzpKey || !window.Razorpay) {
        showToast('Razorpay checkout is not ready.', 'error');
        return;
      }

      const options = {
        key: rzpKey,
        amount: order.amount,
        currency: order.currency,
        name: 'BuyBuddy AI',
        description: 'Order Payment',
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
                line_items: cart.map((i) => ({ id: i.id, quantity: i.quantity })),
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
          name: typeof window !== 'undefined' ? localStorage.getItem('userName') || 'Customer' : 'Customer',
        },
        theme: { color: '#111827' },
      };

      const rzp1 = new window.Razorpay(options);
      rzp1.open();
    } catch {
      showToast('Failed to initiate payment.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      <Navbar />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 md:px-6 py-10 space-y-8">
        <div className="border-b border-[#E5E5E5] pb-4 flex items-center justify-between">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#171717]">
            Complete Payment
          </h1>
          <Link href="/checkout" className="text-[13px] text-[#087F8C] hover:underline">
            ← Back to Checkout
          </Link>
        </div>

        {cart.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-[14px] text-[#6B6B6B] mb-5">No active items to pay for.</p>
            <Link
              href="/"
              className="px-6 py-2.5 bg-[#111827] text-white text-[13px] font-medium rounded-md"
            >
              Return to Shop
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-7 divide-y divide-[#E5E5E5] border-y border-[#E5E5E5]">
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

            <div className="md:col-span-5 bg-[#F6F6F4] rounded-lg p-6 space-y-5">
              <div className="space-y-2 text-[13px]">
                <div className="flex justify-between text-[#6B6B6B]">
                  <span>Subtotal</span>
                  <span className="text-[#171717] font-medium">₹{cartTotal.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-[#6B6B6B]">
                  <span>Delivery</span>
                  <span className="text-[#171717] font-medium">
                    {deliveryCharges === 0 ? 'Free' : `₹${deliveryCharges}`}
                  </span>
                </div>
                <div className="pt-3 border-t border-[#E5E5E5] flex justify-between items-baseline">
                  <span className="text-[15px] font-semibold text-[#171717]">Total</span>
                  <span className="text-xl font-bold text-[#171717]">₹{finalTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handlePayNow}
                className="w-full py-3 px-4 bg-[#111827] hover:bg-black text-white text-[14px] font-medium rounded-md transition-colors"
              >
                Pay ₹{finalTotal.toLocaleString('en-IN')}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[12px] text-[#6B6B6B]">
                <ShieldCheck className="w-4 h-4 text-[#15803D]" />
                <span>Secured by Razorpay</span>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
