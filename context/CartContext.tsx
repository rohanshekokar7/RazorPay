'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';

export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number | null;
  description: string;
  inStock: boolean;
  imageUrl?: string | null;
  category?: string | null;
}

export interface CartItem extends Product {
  quantity: number;
  offerId?: string;
  approvedDiscountPct?: number;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, offerMeta?: { offerId: string; negotiatedUnitPrice: number; approvedDiscountPct: number }) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  cartTotal: number;
  cartOriginalTotal: number;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  recentlyViewed: Product[];
  recordRecentlyViewed: (product: Product) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem('buybuddy_cart');
      const savedRecent = localStorage.getItem('buybuddy_recently_viewed');
      queueMicrotask(() => {
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          if (Array.isArray(parsed)) setCart(parsed);
        }
        if (savedRecent) {
          const parsedRecent = JSON.parse(savedRecent);
          if (Array.isArray(parsedRecent)) setRecentlyViewed(parsedRecent);
        }
      });
    } catch {
      // Ignore storage parse errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('buybuddy_cart', JSON.stringify(cart));
    } catch {
      // Ignore storage write errors
    }
  }, [cart]);

  const addToCart = useCallback((
    product: Product,
    quantity = 1,
    offerMeta?: { offerId: string; negotiatedUnitPrice: number; approvedDiscountPct: number }
  ) => {
    setCart((prev) => {
      const unitPrice = offerMeta ? offerMeta.negotiatedUnitPrice : product.price;
      const originalBase = product.originalPrice ?? (offerMeta ? product.price : null);
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? {
                ...item,
                price: offerMeta ? unitPrice : item.price,
                originalPrice: originalBase ?? item.originalPrice,
                quantity: offerMeta ? quantity : item.quantity + quantity,
                offerId: offerMeta ? offerMeta.offerId : item.offerId,
                approvedDiscountPct: offerMeta ? offerMeta.approvedDiscountPct : item.approvedDiscountPct,
              }
            : item
        );
      }
      return [
        ...prev,
        {
          ...product,
          price: unitPrice,
          originalPrice: originalBase,
          quantity,
          ...(offerMeta ? { offerId: offerMeta.offerId, approvedDiscountPct: offerMeta.approvedDiscountPct } : {}),
        },
      ];
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        return prev.filter((item) => item.id !== productId);
      }
      return prev.map((item) =>
        item.id === productId ? { ...item, quantity } : item
      );
    });
  }, []);

  const clearCart = useCallback(() => setCart([]), []);
  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const recordRecentlyViewed = useCallback((product: Product) => {
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((p) => p.id !== product.id);
      const updated = [product, ...filtered].slice(0, 8);
      try {
        localStorage.setItem('buybuddy_recently_viewed', JSON.stringify(updated));
      } catch {
        // Ignore storage write errors
      }
      return updated;
    });
  }, []);

  const cartTotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const cartOriginalTotal = cart.reduce(
    (total, item) => total + (item.originalPrice && item.originalPrice > item.price ? item.originalPrice : item.price) * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartTotal,
        cartOriginalTotal,
        isCartOpen,
        openCart,
        closeCart,
        recentlyViewed,
        recordRecentlyViewed,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
