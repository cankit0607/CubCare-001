import type { Express } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Replit Auth
  await setupAuth(app);
  registerAuthRoutes(app);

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

  // Orders (Protected)
  app.get(api.orders.list.path, async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const orders = await storage.getOrders(req.user.claims.sub); 
    res.json(orders);
  });

  app.get(api.orders.get.path, async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const order = await storage.getOrder(Number(req.params.id));
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json(order);
  });

  app.post(api.orders.create.path, async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    try {
      const input = api.orders.create.input.parse(req.body);
      const order = await storage.createOrder(req.user.claims.sub, input.items);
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

  // Chat (Protected)
  app.get(api.messages.list.path, async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const messages = await storage.getMessages(req.user.claims.sub);
    res.json(messages);
  });

  app.post(api.messages.send.path, async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    try {
      const input = api.messages.send.input.parse(req.body);
      const message = await storage.createMessage(req.user.claims.sub, input);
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

  // User Profile (Protected)
  app.get(api.user.get.path, async (req: any, res) => {
     if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
     const user = await storage.getUser(req.user.claims.sub);
     res.json(user);
  });

  app.patch(api.user.update.path, async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    try {
      const input = api.user.update.input.parse(req.body);
      const user = await storage.updateUserProfile(req.user.claims.sub, input);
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

  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const existingProducts = await storage.getProducts();
  if (existingProducts.length === 0) {
    const productsToInsert = [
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
        name: "Leather Baby Shoes",
        description: "Soft sole leather shoes for first steps.",
        price: 3000, // $30.00
        category: "accessories",
        imageUrl: "https://images.unsplash.com/photo-1515347619252-60a6bf4fffce?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
        stock: 25
      }
    ];

    const { db } = await import("./db");
    const { products } = await import("@shared/schema");
    
    for (const p of productsToInsert) {
      await db.insert(products).values(p);
    }
  }
}
