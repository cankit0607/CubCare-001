import { useState, useEffect, useCallback } from "react";
import { useAuth } from "./use-auth";
import { useToast } from "./use-toast";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { useQueryClient } from "@tanstack/react-query";

interface WishlistItem {
  productId: number;
  name: string;
  price: number;
  image: string;
  category: string;
  addedAt: any;
}

export function useWishlist() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load wishlist
  useEffect(() => {
    const loadWishlist = async () => {
      if (!user?.uid || !db) {
        setIsLoading(false);
        return;
      }

      try {
        const wishlistRef = doc(db, "wishlists", user.uid);
        const wishlistDoc = await getDoc(wishlistRef);

        if (wishlistDoc.exists()) {
          const data = wishlistDoc.data();
          setWishlistItems(data.items || []);
        }
      } catch (error: any) {
        console.error("Error loading wishlist:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadWishlist();
  }, [user?.uid]);

  const addToWishlist = useCallback(async (product: {
    id: number;
    name: string;
    price: number;
    imageUrl: string;
    category: string;
  }) => {
    if (!user?.uid || !db) {
      toast({
        title: "Authentication Required",
        description: "Please log in to add items to wishlist.",
        variant: "destructive",
      });
      return;
    }

    try {
      const wishlistRef = doc(db, "wishlists", user.uid);
      const wishlistDoc = await getDoc(wishlistRef);

      const currentItems: WishlistItem[] = wishlistDoc.exists()
        ? wishlistDoc.data().items || []
        : [];

      // Check if already in wishlist
      if (currentItems.some((item) => item.productId === product.id)) {
        toast({
          title: "Already in Wishlist",
          description: "This item is already in your wishlist.",
        });
        return;
      }

      const newItem: WishlistItem = {
        productId: product.id,
        name: product.name,
        price: product.price,
        image: product.imageUrl,
        category: product.category,
        addedAt: serverTimestamp(),
      };

      const updatedItems = [...currentItems, newItem];

      await setDoc(
        wishlistRef,
        {
          userId: user.uid,
          items: updatedItems,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setWishlistItems(updatedItems);
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      
      toast({
        title: "Added to Wishlist",
        description: "Item added to your wishlist.",
      });
    } catch (error: any) {
      console.error("Error adding to wishlist:", error);
      toast({
        title: "Error",
        description: "Failed to add item to wishlist.",
        variant: "destructive",
      });
    }
  }, [user?.uid, toast, queryClient]);

  const removeFromWishlist = useCallback(async (productId: number) => {
    if (!user?.uid || !db) return;

    try {
      const wishlistRef = doc(db, "wishlists", user.uid);
      const wishlistDoc = await getDoc(wishlistRef);

      const currentItems: WishlistItem[] = wishlistDoc.exists()
        ? wishlistDoc.data().items || []
        : [];

      const updatedItems = currentItems.filter((item) => item.productId !== productId);

      await setDoc(
        wishlistRef,
        {
          userId: user.uid,
          items: updatedItems,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setWishlistItems(updatedItems);
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      
      toast({
        title: "Removed from Wishlist",
        description: "Item removed from your wishlist.",
      });
    } catch (error: any) {
      console.error("Error removing from wishlist:", error);
      toast({
        title: "Error",
        description: "Failed to remove item from wishlist.",
        variant: "destructive",
      });
    }
  }, [user?.uid, toast, queryClient]);

  const isInWishlist = useCallback((productId: number) => {
    return wishlistItems.some((item) => item.productId === productId);
  }, [wishlistItems]);

  return {
    wishlistItems,
    isLoading,
    addToWishlist,
    removeFromWishlist,
    isInWishlist,
  };
}
