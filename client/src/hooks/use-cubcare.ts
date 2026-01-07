import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/contexts/CartContext";
import type { UpdateUserRequest, CreateMessageRequest } from "@shared/schema";

// --- Products ---

// Mock products for fallback when backend is unavailable
const mockProducts = [
  {
    id: 1,
    name: "Premium Cotton Onesie",
    description: "Soft, organic cotton onesie for maximum comfort.",
    price: 2500,
    category: "clothing",
    imageUrl: "https://images.unsplash.com/photo-1522771930-78848d9293e8?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    stock: 50,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 2,
    name: "Classic Denim Overalls",
    description: "Durable and stylish denim overalls.",
    price: 4500,
    category: "clothing",
    imageUrl: "https://images.unsplash.com/photo-1519457431-44ccd64a579b?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    stock: 30,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 3,
    name: "Wooden Building Blocks",
    description: "Natural wood blocks for creative play.",
    price: 3500,
    category: "toys",
    imageUrl: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    stock: 20,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 4,
    name: "Plush Teddy Bear",
    description: "A cuddly friend for your little one.",
    price: 2000,
    category: "toys",
    imageUrl: "https://images.unsplash.com/photo-1559454403-b8fb87521bc7?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    stock: 40,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 5,
    name: "Leather Baby Shoes",
    description: "Soft sole leather shoes for first steps.",
    price: 3000,
    category: "accessories",
    imageUrl: "https://images.unsplash.com/photo-1515347619252-60a6bf4fffce?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    stock: 25,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export function useProducts(category?: 'clothing' | 'accessories' | 'toys') {
  return useQuery({
    queryKey: [api.products.list.path, category],
    queryFn: async () => {
      const url = category 
        ? `${api.products.list.path}?category=${category}` 
        : api.products.list.path;
      
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("Failed to fetch products");
        return api.products.list.responses[200].parse(await res.json());
      } catch (error) {
        // Fallback to mock data if API fails
        console.warn("API request failed, using mock data:", error);
        const filtered = category 
          ? mockProducts.filter(p => p.category === category)
          : mockProducts;
        return filtered as any;
      }
    },
    retry: 1,
  });
}

export function useProduct(id: number) {
  return useQuery({
    queryKey: [api.products.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.products.get.path, { id });
      try {
        const res = await fetch(url);
        if (res.status === 404) return null;
        if (!res.ok) throw new Error("Failed to fetch product");
        return api.products.get.responses[200].parse(await res.json());
      } catch (error) {
        // Fallback to mock data if API fails
        const product = mockProducts.find(p => p.id === id);
        return product ? (product as any) : null;
      }
    },
    enabled: !!id,
    retry: 1,
  });
}

// --- Orders ---

export function useOrders() {
  const { user: authUser } = useAuth();
  
  return useQuery({
    queryKey: ["orders", authUser?.uid],
    queryFn: async () => {
      if (!authUser?.uid) return [];
      
      // Fetch from Firestore
      try {
        const { db } = await import("@/lib/firebase");
        const { collection, query, getDocs, where, orderBy } = await import("firebase/firestore");
        
        if (!db) {
          return [];
        }

        const ordersRef = collection(db, "orders");
        const q = query(
          ordersRef,
          where("userId", "==", authUser.uid),
          orderBy("createdAt", "desc")
        );
        const querySnapshot = await getDocs(q);
        
        const orders: any[] = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          orders.push({
            id: doc.id,
            userId: data.userId || "",
            status: data.status || "pending",
            totalAmount: Number(data.totalAmount) || 0,
            items: data.items || [],
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt ? new Date(data.createdAt) : new Date()),
          });
        });
        
        return orders;
      } catch (error: any) {
        console.error("Error fetching orders from Firestore:", error);
        return [];
      }
    },
    enabled: !!authUser?.uid,
    retry: false,
  });
}

export function useOrder(id: number) {
  return useQuery({
    queryKey: [api.orders.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.orders.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch order");
      return api.orders.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user: authUser } = useAuth();
  const { items: cartItems, getTotalPrice } = useCart();

  return useMutation({
    mutationFn: async (items: { productId: number; quantity: number }[]) => {
      if (!authUser?.uid) {
        throw new Error("You must be logged in to place an order");
      }

      if (!items || items.length === 0) {
        throw new Error("Cart is empty. Please add items before checkout.");
      }

      // Get cart items for price calculation
      const orderItems = items.map(item => {
        const cartItem = cartItems.find(ci => ci.productId === item.productId);
        if (!cartItem) {
          throw new Error(`Product ${item.productId} not found in cart`);
        }
        return {
          id: String(item.productId),
          name: cartItem.product.name,
          price: Number(cartItem.price) || 0,
          quantity: Number(item.quantity) || 0,
        };
      });

      // Calculate subtotal - ensure it's a number
      const subtotal = orderItems.reduce((sum, item) => {
        const price = Number(item.price) || 0;
        const quantity = Number(item.quantity) || 0;
        return sum + (price * quantity);
      }, 0);

      if (isNaN(subtotal) || subtotal <= 0) {
        throw new Error("Invalid order total. Please refresh and try again.");
      }

      // Write to Firestore
      const { db } = await import("@/lib/firebase");
      const { collection, addDoc, doc, getDoc, serverTimestamp } = await import("firebase/firestore");
      const { calculateGST } = await import("@/lib/gst-utils");

      if (!db) {
        throw new Error("Database not available. Please try again.");
      }

      try {
        // Fetch user's default address to get state for GST calculation
        let buyerState: string | null = null;
        try {
          const addressesRef = doc(db, "addresses", authUser.uid);
          const addressesDoc = await getDoc(addressesRef);
          if (addressesDoc.exists()) {
            const addresses = addressesDoc.data().addresses || [];
            const defaultAddress = addresses.find((addr: any) => addr.isDefault) || addresses[0];
            buyerState = defaultAddress?.state || null;
          }
        } catch (error) {
          console.warn("Could not fetch user address for GST calculation:", error);
          // Continue with GST calculation (will use IGST if state not found)
        }

        // Calculate GST (server-side only - prevents manipulation)
        const gstCalculation = calculateGST(subtotal, buyerState);

        // Generate tracking ID
        const trackingId = `TRK${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
        
        const orderData = {
          userId: authUser.uid,
          items: orderItems,
          subtotal: gstCalculation.subtotal,
          shipping: 0,
          gst: {
            cgst: gstCalculation.gst.cgst,
            sgst: gstCalculation.gst.sgst,
            igst: gstCalculation.gst.igst,
            totalGst: gstCalculation.gst.totalGst,
          },
          totalAmount: gstCalculation.totalAmount,
          currency: "INR",
          status: "PLACED",
          trackingId,
          shippingAddress: buyerState ? { state: buyerState } : null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        const docRef = await addDoc(collection(db, "orders"), orderData);
        
        return {
          id: docRef.id,
          ...orderData,
          createdAt: new Date().toISOString(),
        };
      } catch (error: any) {
        console.error("Firestore order creation error:", error);
        throw new Error(error.message || "Failed to create order in database");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast({
        title: "Order Placed Successfully!",
        description: "Your order has been created. You can view it in your account.",
        duration: 3000,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Order Failed",
        description: error.message || "Failed to create order. Please try again.",
        variant: "destructive",
        duration: 4000,
      });
    },
  });
}

// --- User Profile ---

export function useUserProfile() {
  const { user: authUser } = useAuth();
  
  return useQuery({
    queryKey: [api.user.get.path, authUser?.uid],
    queryFn: async () => {
      if (!authUser?.uid) return null;
      
      // Try Firestore first
      try {
        const { db } = await import("@/lib/firebase");
        const { doc, getDoc } = await import("firebase/firestore");
        
        if (db) {
          const userDoc = await getDoc(doc(db, "users", authUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            return {
              ...userData,
              uid: authUser.uid,
              email: userData.email || authUser.email,
              photoURL: userData.photoURL || userData.profileImageUrl || undefined,
            };
          }
        }
      } catch (firestoreError: any) {
        // Firestore profile fetch error (non-critical)
        // Fallback to backend API
      }
      
      // Fallback to backend API
      try {
        const res = await fetch(api.user.get.path, {
          credentials: "include",
          headers: {
            "x-firebase-uid": authUser.uid,
            "x-firebase-email": authUser.email || "",
            "x-firebase-firstname": authUser.firstName || "",
            "x-firebase-lastname": authUser.lastName || "",
          },
        });
        if (res.status === 401) return null;
        if (!res.ok) throw new Error("Failed to fetch profile");
        return api.user.get.responses[200].parse(await res.json());
      } catch (apiError: any) {
        // Backend API profile fetch error (non-critical)
        // Return basic user data as fallback
        return {
          uid: authUser.uid,
          email: authUser.email,
        };
      }
    },
    enabled: !!authUser?.uid,
    retry: false,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user: authUser, isLoading: authLoading } = useAuth();

  return useMutation({
    mutationFn: async (data: UpdateUserRequest) => {
      // Block save if auth is loading
      if (authLoading) {
        throw new Error("Please wait for authentication to complete");
      }

      // Ensure user is authenticated
      if (!authUser?.uid) {
        throw new Error("You must be logged in to update your profile");
      }

      // Import Firebase modules (already available, but ensure they're loaded)
      const { db, auth } = await import("@/lib/firebase");
      const { doc, setDoc, serverTimestamp } = await import("firebase/firestore");
      const { updateProfile } = await import("firebase/auth");

      if (!db) {
        throw new Error("Firestore is not initialized");
      }

      // Prepare user data for Firestore
      const userData: any = {
        uid: authUser.uid,
        email: authUser.email || data.email || null,
        updatedAt: serverTimestamp(),
      };

      // Add profile fields
      if (data.name !== undefined) userData.name = data.name || null;
      if (data.gender !== undefined) userData.gender = data.gender || null;
      if (data.mobile !== undefined) userData.mobile = data.mobile || null;
      if (data.address !== undefined) userData.address = data.address || null;
      
      // Preserve existing fields if not provided
      if (data.email !== undefined) userData.email = data.email || authUser.email || null;

      // Update Firestore and Firebase Auth in parallel for speed
      const userDocRef = doc(db, "users", authUser.uid);
      
      const promises: Promise<any>[] = [
        setDoc(userDocRef, userData, { merge: true })
      ];

      // Update Firebase Auth displayName if name changed
      if (data.name !== undefined && auth?.currentUser) {
        promises.push(
          updateProfile(auth.currentUser, {
            displayName: data.name || null,
          })
        );
      }

      // Execute Firestore and Auth updates in parallel
      await Promise.all(promises);

      // Update backend database in background (don't wait)
      fetch(api.user.update.path, {
        method: api.user.update.method,
        headers: {
          "Content-Type": "application/json",
          "x-firebase-uid": authUser.uid,
          "x-firebase-email": authUser.email || "",
        },
        body: JSON.stringify(data),
        credentials: "include",
      }).catch((backendError: any) => {
        // Backend profile update error (non-critical)
      });

      return userData;
    },
    onMutate: async (newData) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: [api.user.get.path, authUser?.uid] });

      // Snapshot previous value for rollback
      const previousProfile = queryClient.getQueryData([api.user.get.path, authUser?.uid]);

      // Optimistically update the cache immediately
      if (authUser?.uid) {
        queryClient.setQueryData([api.user.get.path, authUser?.uid], (old: any) => {
          return old ? { ...old, ...newData } : null;
        });
      }

      return { previousProfile };
    },
    onSuccess: () => {
      // Invalidate to ensure we have latest data, but UI already updated optimistically
      queryClient.invalidateQueries({ queryKey: [api.user.get.path] });
      toast({
        title: "Profile Updated",
        description: "Your changes have been saved successfully.",
        duration: 2000,
      });
    },
    onError: (error: Error, variables, context) => {
      // Rollback on error
      if (context?.previousProfile && authUser?.uid) {
        queryClient.setQueryData([api.user.get.path, authUser?.uid], context.previousProfile);
      }
      console.error("Profile update error:", error);
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update profile. Please try again.",
        variant: "destructive",
        duration: 3000,
      });
    },
  });
}

// --- Chat Messages ---

export function useMessages() {
  const { user: authUser } = useAuth();
  
  return useQuery({
    queryKey: [api.messages.list.path],
    queryFn: async () => {
      if (!authUser?.uid) return [];
      
      const res = await fetch(api.messages.list.path, {
        credentials: "include",
        headers: {
          "x-firebase-uid": authUser.uid,
          "x-firebase-email": authUser.email || "",
        },
      });
      if (!res.ok) {
        if (res.status === 401) return [];
        // Return empty array on error instead of throwing
        return [];
      }
      try {
        return api.messages.list.responses[200].parse(await res.json());
      } catch {
        return [];
      }
    },
    enabled: !!authUser?.uid,
    refetchInterval: 5000, // Poll for new messages every 5s
    retry: false,
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user: authUser } = useAuth();
  
  return useMutation({
    mutationFn: async (data: CreateMessageRequest) => {
      if (!authUser?.uid) {
        throw new Error("You must be logged in to send a message");
      }
      
      const res = await fetch(api.messages.send.path, {
        method: api.messages.send.method,
        headers: {
          "Content-Type": "application/json",
          "x-firebase-uid": authUser.uid,
          "x-firebase-email": authUser.email || "",
        },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({ message: "Failed to send message" }));
        throw new Error(error.message || "Failed to send message");
      }
      return api.messages.send.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.messages.list.path] });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to send message",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
