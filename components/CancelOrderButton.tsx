'use client';

import { useState } from 'react';
import { Loader2, AlertTriangle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/context/ToastContext';

export function CancelOrderButton({ orderId, orderDate }: { orderId: string; orderDate: string }) {
  const [isCancelling, setIsCancelling] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const router = useRouter();
  const { showToast } = useToast();

  const now = new Date();
  const date = new Date(orderDate);
  const diffTime = Math.abs(now.getTime() - date.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  const canCancel = diffDays <= 7;

  const handleCancel = async () => {
    setShowConfirmModal(false);
    setIsCancelling(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
      });
      const data = await res.json();

      if (res.ok) {
        showToast('Order cancelled successfully.', 'info');
        router.refresh();
      } else {
        showToast(data.error || 'Failed to cancel order.', 'error');
      }
    } catch {
      showToast('An error occurred while cancelling.', 'error');
    } finally {
      setIsCancelling(false);
    }
  };

  if (!canCancel) {
    return <span className="text-[12px] text-[#6B6B6B]">Return window closed</span>;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowConfirmModal(true)}
        disabled={isCancelling}
        className="px-3.5 py-2 text-[12px] font-medium text-[#B42318] bg-white border border-[#E5E5E5] hover:border-[#B42318] rounded-md transition-colors disabled:opacity-50 inline-flex items-center gap-1.5"
      >
        {isCancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        <span>Cancel Order</span>
      </button>

      {showConfirmModal && (
        <div
          className="fixed inset-0 z-[100] bg-[#111827]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cancel order confirmation"
        >
          <div className="bg-white rounded-lg shadow-2xl border border-[#E5E5E5] w-full max-w-md overflow-hidden">
            <div className="p-6">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center mb-4">
                <AlertTriangle className="h-5 w-5 text-[#B42318]" />
              </div>
              <h3 className="font-heading text-lg font-semibold text-[#171717] mb-2">
                Cancel order #{orderId.substring(0, 8).toUpperCase()}?
              </h3>
              <p className="text-[13px] text-[#6B6B6B] leading-relaxed">
                This action cannot be undone. Refunds typically process within 3–5 business days.
              </p>
            </div>

            <div className="bg-[#F6F6F4] px-6 py-4 border-t border-[#E5E5E5] flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 text-[13px] font-medium text-[#171717] bg-white border border-[#E5E5E5] rounded-md hover:bg-[#F6F6F4] transition-colors"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 text-[13px] font-medium text-white bg-[#B42318] hover:bg-red-800 rounded-md transition-colors"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
