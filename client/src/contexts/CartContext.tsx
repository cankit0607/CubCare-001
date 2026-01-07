import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { Product } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

export interface CartItem {
  productId: number;
  product: Product;
  quantity: number;
  price: number; // Price at time of adding (in cents)
}

interface CartContextType {
  items: CartItem[];
  addItem: (product: Product, quantity?: number) => void;
  removeItem: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
  getTotalPrice: () => number;
  getItemCount: () => number;
  getItemQuantity: (productId: number) => number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "cubcare_cart";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const { toast } = useToast();

  // Load cart from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY);
      if (stored) {
        const parsedItems = JSON.parse(stored);
        // Ensure all prices and quantities are numbers (fix NaN issues)
        const sanitizedItems = parsedItems.map((item: any) => ({
          ...item,
          productId: Number(item.productId) || 0,
          quantity: Number(item.quantity) || 1,
          price: Number(item.price) || 0,
        })).filter((item: any) => item.productId > 0 && item.quantity > 0 && item.price >= 0);
        setItems(sanitizedItems);
      }
    } catch (error) {
      console.error("Failed to load cart from localStorage:", error);
      localStorage.removeItem(CART_STORAGE_KEY);
    }
  }, []);

  // Save cart to localStorage whenever items change
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
      console.error("Failed to save cart to localStorage:", error);
    }
  }, [items]);

  const addItem = useCallback((product: Product, quantity: number = 1) => {
    setItems((prevItems) => {
      const existingItem = prevItems.find((item) => item.productId === product.id);

      if (existingItem) {
        // Update quantity if item already exists
        const updatedItems = prevItems.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
        toast({
          title: "Cart Updated",
          description: `${product.name} quantity updated.`,
          duration: 2000,
        });
        return updatedItems;
      } else {
        // Add new item - ensure all values are numbers
        const newItem: CartItem = {
          productId: Number(product.id) || 0,
          product,
          quantity: Number(quantity) || 1,
          price: Number(product.price) || 0,
        };
        toast({
          title: "Added to Cart",
          description: `${product.name} added to your cart.`,
          duration: 2000,
        });
        return [...prevItems, newItem];
      }
    });
  }, [toast]);

  const removeItem = useCallback((productId: number) => {
    setItems((prevItems) => {
      const item = prevItems.find((i) => i.productId === productId);
      const updatedItems = prevItems.filter((item) => item.productId !== productId);
      if (item) {
        toast({
          title: "Removed from Cart",
          description: `${item.product.name} removed from your cart.`,
          duration: 2000,
        });
      }
      return updatedItems;
    });
  }, [toast]);

  const updateQuantity = useCallback((productId: number, quantity: number) => {
    const numQuantity = Number(quantity) || 0;
    if (numQuantity <= 0) {
      removeItem(productId);
      return;
    }

    setItems((prevItems) =>
      prevItems.map((item) =>
        item.productId === productId ? { ...item, quantity: numQuantity } : item
      )
    );
  }, [removeItem]);

  const clearCart = useCallback(() => {
    setItems([]);
    toast({
      title: "Cart Cleared",
      description: "All items removed from cart.",
      duration: 2000,
    });
  }, [toast]);

  // Memoize calculations to prevent unnecessary re-renders
  // Ensure all prices and quantities are numbers to prevent NaN
  const totalPrice = useMemo(() => {
    return items.reduce((sum, item) => {
      const price = Number(item.price) || 0;
      const quantity = Number(item.quantity) || 0;
      return sum + price * quantity;
    }, 0);
  }, [items]);

  const itemCount = useMemo(() => {
    return items.reduce((count, item) => {
      const quantity = Number(item.quantity) || 0;
      return count + quantity;
    }, 0);
  }, [items]);

  const getTotalPrice = useCallback(() => {
    // Ensure we always return a number, never NaN
    const total = totalPrice;
    return isNaN(total) ? 0 : total;
  }, [totalPrice]);
  
  const getItemCount = useCallback(() => {
    const count = itemCount;
    return isNaN(count) ? 0 : count;
  }, [itemCount]);

  const getItemQuantity = useCallback((productId: number) => {
    const item = items.find((i) => i.productId === productId);
    return item?.quantity || 0;
  }, [items]);

  const value: CartContextType = {
    items,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    getTotalPrice,
    getItemCount,
    getItemQuantity,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

