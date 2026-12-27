'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useHydrated } from '@/lib/use-hydrated';
import { MAX_CART_QUANTITY, parseStoredCart } from '@/lib/commerce/cart-storage';

export interface CartItem {
  id: string;
  productId: string;
  variantId?: string;
  name: string;
  price: number;
  image: string;
  size: string;
  quantity: number;
  category: string;
  storeWorld: 'clothing' | 'shoes';
}

interface CartContextType {
  clothingItems: CartItem[];
  shoeItems: CartItem[];
  activeItems: CartItem[];
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addToCart: (item: Omit<CartItem, 'id' | 'quantity'>, quantity?: number) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, delta: number) => void;
  updateCartPrices: (prices: Record<string, number>) => void;
  clearCart: (world?: 'clothing' | 'shoes') => void;
  clothingTotal: number;
  shoeTotal: number;
  activeTotal: number;
  clothingCount: number;
  shoeCount: number;
  activeCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children, currentWorld }: { children: React.ReactNode; currentWorld: 'clothing' | 'shoes' }) {
  const [clothingItems, setClothingItems] = useState<CartItem[]>([]);
  const [shoeItems, setShoeItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        setClothingItems(parseStoredCart(localStorage.getItem('km_cart_clothing'), 'clothing'));
        setShoeItems(parseStoredCart(localStorage.getItem('km_cart_shoes'), 'shoes'));
      } catch {}
      setReady(true);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem('km_cart_clothing', JSON.stringify(clothingItems)); } catch {}
  }, [clothingItems, ready]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem('km_cart_shoes', JSON.stringify(shoeItems)); } catch {}
  }, [shoeItems, ready]);

  const activeItems = currentWorld === 'shoes' ? shoeItems : clothingItems;

  const addToCart = (item: Omit<CartItem, 'id' | 'quantity'>, quantity = 1) => {
    const amount = Number.isInteger(quantity) ? Math.max(1, Math.min(MAX_CART_QUANTITY, quantity)) : 1;
    const isShoe = item.storeWorld === 'shoes';
    const updater = isShoe ? setShoeItems : setClothingItems;

    updater(prev => {
      const existingIdx = prev.findIndex(p => item.variantId ? p.variantId === item.variantId : p.productId === item.productId && p.size === item.size);
      if (existingIdx > -1) {
        return prev.map((entry, index) => index === existingIdx
          ? { ...entry, quantity: Math.min(MAX_CART_QUANTITY, entry.quantity + amount) } : entry);
      }
      const newItem: CartItem = {
        ...item,
        id: `${item.productId}-${item.size}-${Date.now()}`,
        quantity: amount
      };
      return [...prev, newItem];
    });

    setIsCartOpen(true);
  };

  const removeFromCart = (id: string) => {
    setClothingItems(prev => prev.filter(item => item.id !== id));
    setShoeItems(prev => prev.filter(item => item.id !== id));
  };

  const updateQuantity = (id: string, delta: number) => {
    const update = (prev: CartItem[]) => prev.flatMap(item => {
      if (item.id !== id) return [item];
      const quantity = item.quantity + delta;
      return quantity > 0 ? [{ ...item, quantity: Math.min(MAX_CART_QUANTITY, quantity) }] : [];
    });
    setClothingItems(update);
    setShoeItems(update);
  };

  const updateCartPrices = (prices: Record<string, number>) => {
    const update = (items: CartItem[]) => items.map(item =>
      Number.isFinite(prices[item.id]) && prices[item.id] >= 0 ? { ...item, price: prices[item.id] } : item);
    setClothingItems(update);
    setShoeItems(update);
  };

  const clearCart = (targetWorld?: 'clothing' | 'shoes') => {
    const target = targetWorld || currentWorld;
    if (target === 'shoes') {
      setShoeItems([]);
    } else {
      setClothingItems([]);
    }
  };

  const clothingTotal = clothingItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const shoeTotal = shoeItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const activeTotal = currentWorld === 'shoes' ? shoeTotal : clothingTotal;

  const clothingCount = clothingItems.reduce((acc, item) => acc + item.quantity, 0);
  const shoeCount = shoeItems.reduce((acc, item) => acc + item.quantity, 0);
  const activeCount = currentWorld === 'shoes' ? shoeCount : clothingCount;

  return (
    <CartContext.Provider
      value={{
        clothingItems,
        shoeItems,
        activeItems,
        isCartOpen,
        openCart: () => setIsCartOpen(true),
        closeCart: () => setIsCartOpen(false),
        toggleCart: () => setIsCartOpen(prev => !prev),
        addToCart,
        removeFromCart,
        updateQuantity,
        updateCartPrices,
        clearCart,
        clothingTotal,
        shoeTotal,
        activeTotal,
        clothingCount,
        shoeCount,
        activeCount
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  const hydrated = useHydrated();
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  if (!hydrated) return { ...ctx, clothingItems: [], shoeItems: [], activeItems: [], isCartOpen: false,
    clothingTotal: 0, shoeTotal: 0, activeTotal: 0, clothingCount: 0, shoeCount: 0, activeCount: 0 };
  return ctx;
}
