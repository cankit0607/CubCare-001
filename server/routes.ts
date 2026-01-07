import type { Express } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Use local auth for development (works on localhost)
  // Replit Auth requires REPL_ID and ISSUER_URL env vars
  const useLocalAuth = !process.env.REPL_ID || process.env.NODE_ENV !== "production";

  let setupAuth: any;
  let registerAuthRoutes: any;
  let isAuthenticated: any;

  if (useLocalAuth) {
    // Use local auth for development
    const localAuth = await import("./auth/localAuth");
    setupAuth = localAuth.setupAuth;
    isAuthenticated = localAuth.isAuthenticated;
    registerAuthRoutes = () => {}; // Local auth registers its own routes
  } else {
    // Use Replit Auth for production
    const replitAuth = await import("./replit_integrations/auth");
    setupAuth = replitAuth.setupAuth;
    registerAuthRoutes = replitAuth.registerAuthRoutes;
    isAuthenticated = replitAuth.isAuthenticated;
  }

  // Setup Auth (local or Replit)
  await setupAuth(app);
  registerAuthRoutes(app);
  
  // Import Firebase Auth middleware (works alongside session auth)
  const { isAuthenticated: firebaseAuth } = await import("./auth/firebaseAuth");
  
  // Use Firebase Auth middleware that falls back to session auth
  const combinedIsAuthenticated = firebaseAuth;

  // Products
  app.get(api.products.list.path, async (req, res) => {
    const category = req.query.category as string | undefined;
    const products = await storage.getProducts(category);
    res.json(products);
  });

  app.get(api.products.get.path, async (req, res) => {
    const product = await storage.getProduct(Number(req.params.id));
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json(product);
  });

  // Orders (Protected) - Support both Firebase and session auth
  app.get(api.orders.list.path, combinedIsAuthenticated, async (req: any, res) => {
    const userId = req.firebaseUid || req.user?.claims?.sub || req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const orders = await storage.getOrders(userId); 
    res.json(orders);
  });

  app.get(api.orders.get.path, combinedIsAuthenticated, async (req: any, res) => {
    const userId = req.firebaseUid || req.user?.claims?.sub || req.user?.id;
    const order = await storage.getOrder(Number(req.params.id));
    if (!order) return res.status(404).json({ message: 'Order not found' });
    // Verify order belongs to user
    if (order.userId !== userId) return res.status(403).json({ message: "Forbidden" });
    res.json(order);
  });

  app.post(api.orders.create.path, combinedIsAuthenticated, async (req: any, res) => {
    const userId = req.firebaseUid || req.user?.claims?.sub || req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    try {
      const input = api.orders.create.input.parse(req.body);
      const order = await storage.createOrder(userId, input.items);
      res.status(201).json(order);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Chat (Protected) - Support both Firebase and session auth
  app.get(api.messages.list.path, combinedIsAuthenticated, async (req: any, res) => {
    const userId = req.firebaseUid || req.user?.claims?.sub || req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const messages = await storage.getMessages(userId);
    res.json(messages);
  });

  app.post(api.messages.send.path, combinedIsAuthenticated, async (req: any, res) => {
    const userId = req.firebaseUid || req.user?.claims?.sub || req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    try {
      const input = api.messages.send.input.parse(req.body);
      const message = await storage.createMessage(userId, input);
      res.status(201).json(message);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // User Profile (Protected) - Support both Firebase and session auth
  app.get(api.user.get.path, combinedIsAuthenticated, async (req: any, res) => {
    const userId = req.firebaseUid || req.user?.claims?.sub || req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    // Try to get from schema table first (has profile fields), fallback to auth table
    const user = await storage.getUserProfile(userId) || await storage.getUser(userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  });

  app.patch(api.user.update.path, combinedIsAuthenticated, async (req: any, res) => {
    const userId = req.firebaseUid || req.user?.claims?.sub || req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    try {
      const input = api.user.update.input.parse(req.body);
      const user = await storage.updateUserProfile(userId, input);
      res.json(user);
    } catch (err) {
       if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Admin Routes (Protected - Admin only)
  const { requireAdmin } = await import("./auth/adminAuth");
  
  // Admin: Get all orders
  app.get("/api/admin/orders", combinedIsAuthenticated, async (req: any, res) => {
    // Check admin role from Firestore
    const firebaseUid = req.firebaseUid || req.user?.id;
    if (!firebaseUid) return res.status(401).json({ message: "Unauthorized" });
    
    try {
      const isAdmin = await checkAdminRole(firebaseUid);
      if (!isAdmin) return res.status(403).json({ message: "Admin access required" });
      
      const orders = await storage.getAllOrders();
      res.json(orders);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to fetch orders" });
    }
  });

  // Admin: Update order status
  app.patch("/api/admin/orders/:id/status", combinedIsAuthenticated, async (req: any, res) => {
    const firebaseUid = req.firebaseUid || req.user?.id;
    if (!firebaseUid) return res.status(401).json({ message: "Unauthorized" });
    
    try {
      const isAdmin = await checkAdminRole(firebaseUid);
      if (!isAdmin) return res.status(403).json({ message: "Admin access required" });
      
      const { status } = req.body;
      if (!status || !["pending", "confirmed", "shipped", "delivered", "cancelled"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }
      
      const order = await storage.updateOrderStatus(Number(req.params.id), status);
      res.json(order);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to update order" });
    }
  });

  // Admin: Get all users
  app.get("/api/admin/users", combinedIsAuthenticated, async (req: any, res) => {
    const firebaseUid = req.firebaseUid || req.user?.id;
    if (!firebaseUid) return res.status(401).json({ message: "Unauthorized" });
    
    try {
      const isAdmin = await checkAdminRole(firebaseUid);
      if (!isAdmin) return res.status(403).json({ message: "Admin access required" });
      
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to fetch users" });
    }
  });

  // Admin: Update user role
  app.patch("/api/admin/users/:id/role", combinedIsAuthenticated, async (req: any, res) => {
    const firebaseUid = req.firebaseUid || req.user?.id;
    if (!firebaseUid) return res.status(401).json({ message: "Unauthorized" });
    
    try {
      const isAdmin = await checkAdminRole(firebaseUid);
      if (!isAdmin) return res.status(403).json({ message: "Admin access required" });
      
      const { role } = req.body;
      const user = await storage.updateUserRole(req.params.id, role);
      
      // Also update in Firestore
      const { db } = await import("../client/src/lib/firebase").catch(() => ({ db: null }));
      if (db) {
        const { doc, updateDoc } = await import("firebase/firestore");
        await updateDoc(doc(db as any, "users", req.params.id), { role });
      }
      
      res.json(user);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to update user role" });
    }
  });

  // Admin: Create product
  app.post("/api/admin/products", combinedIsAuthenticated, async (req: any, res) => {
    const firebaseUid = req.firebaseUid || req.user?.id;
    if (!firebaseUid) return res.status(401).json({ message: "Unauthorized" });
    
    try {
      const isAdmin = await checkAdminRole(firebaseUid);
      if (!isAdmin) return res.status(403).json({ message: "Admin access required" });
      
      const { name, description, price, category, imageUrl, stock, ageGroup } = req.body;
      
      if (!name || !description || !price || !category) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      
      const product = await storage.createProduct({
        name,
        description,
        price: Number(price) * 100, // Convert to cents
        category,
        imageUrl: imageUrl || "",
        stock: Number(stock) || 0,
      });
      
      res.status(201).json(product);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to create product" });
    }
  });

  // Admin: Update product
  app.patch("/api/admin/products/:id", combinedIsAuthenticated, async (req: any, res) => {
    const firebaseUid = req.firebaseUid || req.user?.id;
    if (!firebaseUid) return res.status(401).json({ message: "Unauthorized" });
    
    try {
      const isAdmin = await checkAdminRole(firebaseUid);
      if (!isAdmin) return res.status(403).json({ message: "Admin access required" });
      
      const updates: any = {};
      if (req.body.name) updates.name = req.body.name;
      if (req.body.description) updates.description = req.body.description;
      if (req.body.price !== undefined) updates.price = Number(req.body.price) * 100;
      if (req.body.category) updates.category = req.body.category;
      if (req.body.imageUrl !== undefined) updates.imageUrl = req.body.imageUrl;
      if (req.body.stock !== undefined) updates.stock = Number(req.body.stock);
      
      const product = await storage.updateProduct(Number(req.params.id), updates);
      res.json(product);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to update product" });
    }
  });

  // Admin: Delete product
  app.delete("/api/admin/products/:id", combinedIsAuthenticated, async (req: any, res) => {
    const firebaseUid = req.firebaseUid || req.user?.id;
    if (!firebaseUid) return res.status(401).json({ message: "Unauthorized" });
    
    try {
      const isAdmin = await checkAdminRole(firebaseUid);
      if (!isAdmin) return res.status(403).json({ message: "Admin access required" });
      
      await storage.deleteProduct(Number(req.params.id));
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to delete product" });
    }
  });

  // Helper function to check admin role
  async function checkAdminRole(userId: string): Promise<boolean> {
    try {
      // Check Firestore for role
      const { db: firestoreDb } = await import("../client/src/lib/firebase").catch(() => ({ db: null }));
      if (firestoreDb) {
        const { doc, getDoc } = await import("firebase/firestore");
        const userDoc = await getDoc(doc(firestoreDb as any, "users", userId));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          return userData.role === "admin";
        }
      }
      return false;
    } catch (error) {
      console.error("Error checking admin role:", error);
      return false;
    }
  }

  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const existingProducts = await storage.getProducts();
  if (existingProducts.length === 0) {
    const productsToInsert = [
      // Clothing
      {
        name: "Premium Cotton Onesie",
        description: "Soft, organic cotton onesie for maximum comfort.",
        price: 2500, // $25.00
        category: "clothing",
        imageUrl: "https://images.unsplash.com/photo-1522771930-78848d9293e8?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
        stock: 50
      },
      {
        name: "Classic Denim Overalls",
        description: "Durable and stylish denim overalls.",
        price: 4500, // $45.00
        category: "clothing",
        imageUrl: "https://images.unsplash.com/photo-1519457431-44ccd64a579b?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
        stock: 30
      },
      {
        name: "Organic Cotton T-Shirt",
        description: "Comfortable and breathable organic cotton tee.",
        price: 1800, // $18.00
        category: "clothing",
        imageUrl: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500&auto=format&fit=crop&q=60",
        stock: 40
      },
      {
        name: "Fleece Hoodie",
        description: "Warm and cozy fleece hoodie for chilly days.",
        price: 3500, // $35.00
        category: "clothing",
        imageUrl: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=500&auto=format&fit=crop&q=60",
        stock: 25
      },
      {
        name: "Cotton Pajama Set",
        description: "Comfortable two-piece pajama set for bedtime.",
        price: 3200, // $32.00
        category: "clothing",
        imageUrl: "https://images.unsplash.com/photo-1506629082955-511b1aa562c8?w=500&auto=format&fit=crop&q=60",
        stock: 35
      },
      // Toys
      {
        name: "Wooden Building Blocks",
        description: "Natural wood blocks for creative play.",
        price: 3500, // $35.00
        category: "toys",
        imageUrl: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
        stock: 20
      },
      {
        name: "Plush Teddy Bear",
        description: "A cuddly friend for your little one.",
        price: 2000, // $20.00
        category: "toys",
        imageUrl: "https://images.unsplash.com/photo-1559454403-b8fb87521bc7?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
        stock: 40
      },
      {
        name: "Educational Puzzle Set",
        description: "Colorful puzzles to develop cognitive skills.",
        price: 2800, // $28.00
        category: "toys",
        imageUrl: "https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?w=500&auto=format&fit=crop&q=60",
        stock: 30
      },
      {
        name: "Musical Activity Center",
        description: "Interactive musical toy for learning and fun.",
        price: 5500, // $55.00
        category: "toys",
        imageUrl: "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=500&auto=format&fit=crop&q=60",
        stock: 15
      },
      {
        name: "Stacking Rings Toy",
        description: "Classic stacking rings for motor skill development.",
        price: 1500, // $15.00
        category: "toys",
        imageUrl: "https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?w=500&auto=format&fit=crop&q=60",
        stock: 45
      },
      // Accessories
      {
        name: "Leather Baby Shoes",
        description: "Soft sole leather shoes for first steps.",
        price: 3000, // $30.00
        category: "accessories",
        imageUrl: "https://images.unsplash.com/photo-1515347619252-60a6bf4fffce?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
        stock: 25
      },
      {
        name: "Designer Sun Hat",
        description: "Stylish sun hat with UV protection.",
        price: 2200, // $22.00
        category: "accessories",
        imageUrl: "https://images.unsplash.com/photo-1617331529322-6e273f324209?w=500&auto=format&fit=crop&q=60",
        stock: 30
      },
      {
        name: "Baby Backpack",
        description: "Adorable mini backpack for adventures.",
        price: 2800, // $28.00
        category: "accessories",
        imageUrl: "https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=500&auto=format&fit=crop&q=60",
        stock: 20
      },
      {
        name: "Cotton Bib Set",
        description: "Set of 5 soft cotton bibs for mealtime.",
        price: 1200, // $12.00
        category: "accessories",
        imageUrl: "https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=500&auto=format&fit=crop&q=60",
        stock: 50
      },
      {
        name: "Organic Cotton Blanket",
        description: "Ultra-soft organic cotton receiving blanket.",
        price: 3800, // $38.00
        category: "accessories",
        imageUrl: "https://images.unsplash.com/photo-1544538136-9a19074d1a23?w=500&auto=format&fit=crop&q=60",
        stock: 35
      }
    ];

    const { db } = await import("./db");
    const { products } = await import("@shared/schema");
    
    for (const p of productsToInsert) {
      await db.insert(products).values(p);
    }
    
    console.log(`✅ Seeded ${productsToInsert.length} products to database`);
  }
}
