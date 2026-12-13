'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Package, Heart, MapPin, CreditCard, Settings, LogOut } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { AgentSettings } from '@/components/AgentSettings';
import { useAgent } from '@/context/AgentContext';
import { useWishlist } from '@/context/WishlistContext';
import { useToast } from '@/context/ToastContext';

type Section = 'profile' | 'addresses' | 'payments' | 'settings';

export default function AccountPage() {
  const router = useRouter();
  const { mandate } = useAgent();
  const { wishlist } = useWishlist();
  const { showToast } = useToast();

  const [section, setSection] = useState<Section>('profile');
  const [userName, setUserName] = useState<string>('Guest');
  const [userEmail, setUserEmail] = useState<string>('');
  const [savedLocation, setSavedLocation] = useState<string>('Mumbai 400001');
  const [addressInput, setAddressInput] = useState('');

  useEffect(() => {
    document.title = 'My Account | BuyBuddy AI';
    const name = localStorage.getItem('userName');
    const loc = localStorage.getItem('userLocation');
    queueMicrotask(() => {
      if (name) setUserName(name);
      if (loc) {
        setSavedLocation(loc);
        setAddressInput(loc);
      }
    });

    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          if (data.user.name) setUserName(data.user.name);
          if (data.user.email) setUserEmail(data.user.email);
          if (data.user.address) {
            setSavedLocation(data.user.address);
            setAddressInput(data.user.address);
          }
        }
      })
      .catch(() => {
        // Ignore unauthenticated state
      });
  }, []);

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem('userName');
    localStorage.removeItem('isAdmin');
    showToast('Signed out.', 'info');
    router.push('/login');
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressInput.trim()) return;
    const trimmed = addressInput.trim();
    localStorage.setItem('userLocation', trimmed);
    setSavedLocation(trimmed);
    await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: trimmed }),
    }).catch(() => {});
    showToast('Delivery address updated.', 'success');
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 py-10">
        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#171717] mb-8">
          My Account
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Account Navigation Sidebar */}
          <aside className="md:col-span-3 space-y-1 border-b md:border-b-0 md:border-r border-[#E5E5E5] pb-6 md:pb-0 md:pr-6">
            <button
              type="button"
              onClick={() => setSection('profile')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] transition-colors ${
                section === 'profile'
                  ? 'bg-[#F6F6F4] text-[#171717] font-semibold'
                  : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
            >
              <User className="w-4 h-4" strokeWidth={1.7} />
              <span>My Profile</span>
            </button>

            <Link
              href="/orders"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] text-[#6B6B6B] hover:text-[#171717] transition-colors"
            >
              <Package className="w-4 h-4" strokeWidth={1.7} />
              <span>My Orders</span>
            </Link>

            <Link
              href="/wishlist"
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-md text-[13px] text-[#6B6B6B] hover:text-[#171717] transition-colors"
            >
              <span className="flex items-center gap-3">
                <Heart className="w-4 h-4" strokeWidth={1.7} />
                <span>Wishlist</span>
              </span>
              {wishlist.length > 0 && (
                <span className="text-[11px] font-semibold text-[#171717]">{wishlist.length}</span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setSection('addresses')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] transition-colors ${
                section === 'addresses'
                  ? 'bg-[#F6F6F4] text-[#171717] font-semibold'
                  : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
            >
              <MapPin className="w-4 h-4" strokeWidth={1.7} />
              <span>Saved Addresses</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('payments')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] transition-colors ${
                section === 'payments'
                  ? 'bg-[#F6F6F4] text-[#171717] font-semibold'
                  : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
            >
              <CreditCard className="w-4 h-4" strokeWidth={1.7} />
              <span>Payment Methods</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('settings')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] transition-colors ${
                section === 'settings'
                  ? 'bg-[#F6F6F4] text-[#171717] font-semibold'
                  : 'text-[#6B6B6B] hover:text-[#171717]'
              }`}
            >
              <Settings className="w-4 h-4" strokeWidth={1.7} />
              <span>Account Settings</span>
            </button>

            <div className="pt-4 mt-4 border-t border-[#E5E5E5]">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] text-[#B42318] hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.7} />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* Content Panel */}
          <section className="md:col-span-9">
            {section === 'profile' && (
              <div className="space-y-6">
                <h2 className="font-heading text-xl font-semibold text-[#171717]">Profile</h2>
                <div className="divide-y divide-[#E5E5E5] border-y border-[#E5E5E5] text-[14px]">
                  <div className="py-4 flex justify-between">
                    <span className="text-[#6B6B6B]">Name</span>
                    <span className="font-medium text-[#171717]">{userName}</span>
                  </div>
                  {userEmail && (
                    <div className="py-4 flex justify-between">
                      <span className="text-[#6B6B6B]">Email</span>
                      <span className="font-medium text-[#171717]">{userEmail}</span>
                    </div>
                  )}
                  <div className="py-4 flex justify-between">
                    <span className="text-[#6B6B6B]">Default Delivery Location</span>
                    <span className="font-medium text-[#171717]">{savedLocation}</span>
                  </div>
                  <div className="py-4 flex justify-between">
                    <span className="text-[#6B6B6B]">AI Purchasing Mandate</span>
                    <span className={`font-medium ${mandate.isActive ? 'text-[#15803D]' : 'text-[#6B6B6B]'}`}>
                      {mandate.isActive ? `Active (Limit ₹${mandate.maxLimit.toLocaleString('en-IN')})` : 'Inactive'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {section === 'addresses' && (
              <div className="space-y-5 max-w-md">
                <h2 className="font-heading text-xl font-semibold text-[#171717]">Saved Addresses</h2>
                <form onSubmit={handleSaveAddress} className="space-y-4">
                  <div>
                    <label className="block text-[12px] font-medium text-[#6B6B6B] mb-1.5">
                      Primary Delivery City / PIN Code
                    </label>
                    <input
                      type="text"
                      value={addressInput}
                      onChange={(e) => setAddressInput(e.target.value)}
                      placeholder="e.g. Mumbai 400001"
                      className="w-full h-11 px-3.5 border border-[#E5E5E5] focus:border-[#171717] rounded-md text-[14px] text-[#171717] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-medium rounded-md transition-colors"
                  >
                    Save Address
                  </button>
                </form>
              </div>
            )}

            {section === 'payments' && (
              <div className="space-y-4">
                <h2 className="font-heading text-xl font-semibold text-[#171717]">Payment Methods</h2>
                <p className="text-[13px] text-[#6B6B6B]">
                  Payments are processed securely via Razorpay (UPI, Cards, NetBanking). You can also configure an autonomous AI spending mandate in Account Settings.
                </p>
                <div className="p-4 rounded-md bg-[#F6F6F4] border border-[#E5E5E5] flex items-center justify-between">
                  <div>
                    <p className="text-[14px] font-medium text-[#171717]">Razorpay Delegated Mandate</p>
                    <p className="text-[12px] text-[#6B6B6B]">
                      {mandate.isActive
                        ? `Authorized up to ₹${mandate.maxLimit.toLocaleString('en-IN')}`
                        : 'Not currently authorized'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('settings')}
                    className="text-[13px] font-medium text-[#087F8C] hover:underline"
                  >
                    Manage →
                  </button>
                </div>
              </div>
            )}

            {section === 'settings' && (
              <div className="border border-[#E5E5E5] rounded-lg overflow-hidden">
                <AgentSettings />
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
