'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Search, X, Package, CheckCircle2, Clock, Truck } from 'lucide-react';
import { CancelOrderButton } from './CancelOrderButton';
import { ProductImage } from './ProductImage';

interface OrderItem {
  id: string;
  itemName: string;
  amount: number;
  status: string;
  orderDate: string | Date;
  expectedDeliveryDate?: string | Date | null;
  paymentId?: string | null;
  isAutonomous?: boolean;
  matchedProduct?: {
    id: string;
    name: string;
    description: string | null;
    price: number;
    imageUrl?: string | null;
    inStock?: boolean;
  } | null;
}

const STATUS_TABS = ['All', 'Processing', 'Paid', 'Cancelled'] as const;

export function OrderListClient({ orders }: { orders: OrderItem[] }) {
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<(typeof STATUS_TABS)[number]>('All');

  const filteredOrders = orders.filter((order) => {
    const matchesTab =
      activeTab === 'All' ||
      order.status.toLowerCase() === activeTab.toLowerCase();
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      order.itemName.toLowerCase().includes(q) ||
      order.id.toLowerCase().includes(q);
    return matchesTab && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#171717]">
            My Orders
          </h1>
          <p className="text-[13px] text-[#6B6B6B] mt-1">
            {orders.length} {orders.length === 1 ? 'order' : 'orders'} placed
          </p>
        </div>

        <div className="flex items-center h-10 bg-[#F6F6F4] border border-transparent focus-within:bg-white focus-within:border-[#171717] rounded-md px-3 gap-2 w-full sm:w-72 transition-colors">
          <Search className="w-4 h-4 text-[#6B6B6B] shrink-0" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by item or order ID"
            aria-label="Search orders"
            className="flex-1 bg-transparent text-[13px] text-[#171717] placeholder:text-[#6B6B6B] focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Clear order search"
              className="text-[#6B6B6B] hover:text-[#171717]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-6 border-b border-[#E5E5E5] overflow-x-auto hide-scrollbar">
        {STATUS_TABS.map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`pb-3 text-[13px] border-b-2 transition-colors shrink-0 ${
                isActive
                  ? 'border-[#087F8C] text-[#171717] font-semibold'
                  : 'border-transparent text-[#6B6B6B] hover:text-[#171717] font-medium'
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* Orders List with Subtle Dividers */}
      {filteredOrders.length === 0 ? (
        <div className="py-16 text-center flex flex-col items-center">
          <Package className="w-10 h-10 text-[#6B6B6B] mb-3" strokeWidth={1.5} />
          <h2 className="font-heading text-lg font-semibold text-[#171717] mb-1">
            {orders.length === 0 ? 'No orders yet' : 'No matching orders'}
          </h2>
          <p className="text-[13px] text-[#6B6B6B] mb-6 max-w-sm">
            {orders.length === 0
              ? 'When you place an order, it will appear here with tracking and details.'
              : 'Try adjusting your search query or status filter.'}
          </p>
          <Link
            href="/"
            className="px-5 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors"
          >
            Explore Products
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E5E5] border-y border-[#E5E5E5]">
          {filteredOrders.map((order) => {
            const isCancelled = order.status === 'Cancelled';
            const isPaid = order.status === 'Paid';
            const isTrackingOpen = trackingOrderId === order.id;

            return (
              <div key={order.id} className="py-6 space-y-4">
                {/* Order Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#6B6B6B]">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                    <span>
                      Order <strong className="font-semibold text-[#171717]">#{order.id.substring(0, 8).toUpperCase()}</strong>
                    </span>
                    <span>
                      Placed {new Date(order.orderDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                    {order.isAutonomous && (
                      <span className="text-[#087F8C] font-medium">AI Mandate Order</span>
                    )}
                  </div>
                  <span
                    className={`font-semibold ${
                      isCancelled ? 'text-[#B42318]' : isPaid ? 'text-[#15803D]' : 'text-[#171717]'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                {/* Order Item Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      onClick={() => setSelectedOrder(order)}
                      className="w-20 h-20 rounded-md bg-[#F6F6F4] overflow-hidden shrink-0 flex items-center justify-center cursor-pointer"
                    >
                      <ProductImage
                        product={{
                          name: order.itemName,
                          imageUrl: order.matchedProduct?.imageUrl || null,
                        }}
                        width={160}
                        height={160}
                        className="w-full h-full object-contain p-2"
                      />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="text-left text-[15px] font-medium text-[#171717] hover:text-[#087F8C] transition-colors line-clamp-1"
                      >
                        {order.itemName}
                      </button>
                      <p className="text-[16px] font-semibold text-[#171717]">
                        ₹{order.amount.toLocaleString('en-IN')}
                      </p>
                      <p className="text-[12px] text-[#6B6B6B]">
                        {isCancelled
                          ? 'Order cancelled'
                          : order.expectedDeliveryDate
                            ? `Expected delivery: ${new Date(order.expectedDeliveryDate).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`
                            : 'Preparing for dispatch'}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {!isCancelled && (
                      <button
                        type="button"
                        onClick={() => setTrackingOrderId(isTrackingOpen ? null : order.id)}
                        className="px-3.5 py-2 border border-[#E5E5E5] hover:border-[#171717] text-[12px] font-medium text-[#171717] rounded-md transition-colors"
                      >
                        {isTrackingOpen ? 'Hide Tracking' : 'Track Order'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="px-3.5 py-2 bg-[#111827] hover:bg-black text-white text-[12px] font-medium rounded-md transition-colors"
                    >
                      View Details
                    </button>

                    {!isCancelled && (
                      <CancelOrderButton
                        orderId={order.id}
                        orderDate={new Date(order.orderDate).toISOString()}
                      />
                    )}
                  </div>
                </div>

                {/* Minimal Tracking Timeline */}
                {isTrackingOpen && !isCancelled && (
                  <div className="pt-4 mt-2 border-t border-[#E5E5E5] grid grid-cols-3 gap-4 text-[12px]">
                    <div className="flex items-center gap-2 text-[#171717]">
                      <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
                      <div>
                        <p className="font-medium">Order Placed</p>
                        <p className="text-[#6B6B6B]">{new Date(order.orderDate).toLocaleDateString('en-IN')}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[#171717]">
                      <Clock className="w-4 h-4 text-[#087F8C] shrink-0" />
                      <div>
                        <p className="font-medium">{order.status}</p>
                        <p className="text-[#6B6B6B]">Preparing shipment</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[#6B6B6B]">
                      <Truck className="w-4 h-4 shrink-0" />
                      <div>
                        <p className="font-medium">Estimated Delivery</p>
                        <p>
                          {order.expectedDeliveryDate
                            ? new Date(order.expectedDeliveryDate).toLocaleDateString('en-IN')
                            : 'TBD'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111827]/45"
          role="dialog"
          aria-modal="true"
          aria-label="Order Details"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="bg-white rounded-lg max-w-xl w-full shadow-2xl border border-[#E5E5E5] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold text-[#171717]">
                Order #{selectedOrder.id.substring(0, 8).toUpperCase()}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="p-1 text-[#6B6B6B] hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex gap-4 items-center">
                <div className="w-24 h-24 rounded-md bg-[#F6F6F4] p-2 shrink-0 flex items-center justify-center">
                  <ProductImage
                    product={{
                      name: selectedOrder.itemName,
                      imageUrl: selectedOrder.matchedProduct?.imageUrl || null,
                    }}
                    width={200}
                    height={200}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 className="text-[16px] font-semibold text-[#171717]">{selectedOrder.itemName}</h3>
                  <p className="text-[18px] font-bold text-[#171717]">
                    ₹{selectedOrder.amount.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[12px] text-[#6B6B6B]">Status: {selectedOrder.status}</p>
                </div>
              </div>

              <div className="border-t border-[#E5E5E5] pt-4 space-y-2 text-[13px] text-[#6B6B6B]">
                <div className="flex justify-between">
                  <span>Order Date</span>
                  <span className="text-[#171717] font-medium">
                    {new Date(selectedOrder.orderDate).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Expected Delivery</span>
                  <span className="text-[#171717] font-medium">
                    {selectedOrder.expectedDeliveryDate
                      ? new Date(selectedOrder.expectedDeliveryDate).toLocaleDateString('en-IN')
                      : 'TBD'}
                  </span>
                </div>
                {selectedOrder.paymentId && (
                  <div className="flex justify-between">
                    <span>Payment Reference</span>
                    <span className="text-[#171717] font-mono text-[12px]">{selectedOrder.paymentId}</span>
                  </div>
                )}
              </div>

              {selectedOrder.matchedProduct && (
                <div className="pt-2">
                  <Link
                    href={`/products/${selectedOrder.matchedProduct.id}`}
                    className="inline-block text-[13px] font-medium text-[#087F8C] hover:underline"
                  >
                    View product page →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
