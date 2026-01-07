import { db } from "./db";
import { users, products, orders, orderItems, messages } from "@shared/schema";
import { eq } from "drizzle-orm";
import type { User, InsertUser, Product, Order, OrderItem, Message, UpdateUserRequest, CreateMessageRequest, OrderWithItems } from "@shared/schema";
import { authStorage, type IAuthStorage } from "./replit_integrations/auth/storage";

export interface IStorage extends IAuthStorage {
  // Products
  getProducts(category?: string): Promise<Product[]>;
  getProduct(id: number): Promise<Product | undefined>;
  
  // Admin: Products
  createProduct(product: Omit<Product, "id" | "createdAt">): Promise<Product>;
  updateProduct(id: number, updates: Partial<Product>): Promise<Product>;
  deleteProduct(id: number): Promise<void>;
  
  // Orders
  getOrders(userId: string): Promise<Order[]>;
  getOrder(id: number): Promise<OrderWithItems | undefined>;
  createOrder(userId: string, items: { productId: number; quantity: number }[]): Promise<Order>;
  
  // Admin: Orders
  getAllOrders(): Promise<Order[]>;
  updateOrderStatus(id: number, status: string): Promise<Order>;
  
  // Messages
  getMessages(userId: string): Promise<Message[]>;
  createMessage(userId: string, message: CreateMessageRequest): Promise<Message>;

  // User Profile (from schema table with profile fields)
  getUserProfile(id: string): Promise<User | undefined>;
  updateUserProfile(id: string, updates: UpdateUserRequest): Promise<User>;
  
  // Admin: Users
  getAllUsers(): Promise<User[]>;
  updateUserRole(userId: string, role: string): Promise<User>;
}

export class DatabaseStorage implements IStorage {
  // Re-export auth storage methods
  getUser = authStorage.getUser.bind(authStorage);
  upsertUser = authStorage.upsertUser.bind(authStorage);

  // Products
  async getProducts(category?: string): Promise<Product[]> {
    if (category) {
      return await db.select().from(products).where(eq(products.category, category));
    }
    return await db.select().from(products);
  }

  async getProduct(id: number): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    return product;
  }

  // Orders
  async getOrders(userId: string): Promise<Order[]> {
    return await db.select().from(orders).where(eq(orders.userId, userId));
  }

  async getOrder(id: number): Promise<OrderWithItems | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    if (!order) return undefined;

    const items = await db.select({
      id: orderItems.id,
      orderId: orderItems.orderId,
      productId: orderItems.productId,
      quantity: orderItems.quantity,
      price: orderItems.price,
      product: products
    })
    .from(orderItems)
    .innerJoin(products, eq(orderItems.productId, products.id))
    .where(eq(orderItems.orderId, id));

    return { ...order, items };
  }

  async createOrder(userId: string, items: { productId: number; quantity: number }[]): Promise<Order> {
    // Validate input
    if (!items || items.length === 0) {
      throw new Error("Order must contain at least one item");
    }

    // Calculate total and verify stock (simplified)
    let total = 0;
    const orderItemData: any[] = [];

    for (const item of items) {
      // Ensure productId and quantity are numbers
      const productId = Number(item.productId);
      const quantity = Number(item.quantity);

      if (!productId || productId <= 0) {
        throw new Error(`Invalid product ID: ${item.productId}`);
      }
      if (!quantity || quantity <= 0) {
        throw new Error(`Invalid quantity for product ${productId}: ${item.quantity}`);
      }

      const product = await this.getProduct(productId);
      if (!product) {
        throw new Error(`Product ${productId} not found`);
      }

      // Ensure product price is a number
      const productPrice = Number(product.price) || 0;
      if (productPrice <= 0) {
        throw new Error(`Invalid price for product ${productId}`);
      }

      const itemTotal = productPrice * quantity;
      total += itemTotal;

      orderItemData.push({
        productId: productId,
        quantity: quantity,
        price: productPrice
      });
    }

    // Ensure total is a valid number
    const finalTotal = Number(total) || 0;
    if (finalTotal <= 0) {
      throw new Error("Order total must be greater than 0");
    }

    // Transaction would be better here
    const [order] = await db.insert(orders).values({
      userId,
      total: finalTotal,
      status: 'pending'
    }).returning();

    for (const item of orderItemData) {
      await db.insert(orderItems).values({
        orderId: order.id,
        productId: Number(item.productId),
        quantity: Number(item.quantity),
        price: Number(item.price)
      });
    }

    return order;
  }

  // Admin: Products
  async createProduct(productData: Omit<Product, "id" | "createdAt">): Promise<Product> {
    const [product] = await db.insert(products).values({
      ...productData,
      price: Number(productData.price) || 0,
      stock: Number(productData.stock) || 0,
    }).returning();
    return product;
  }

  async updateProduct(id: number, updates: Partial<Product>): Promise<Product> {
    const updateData: any = { ...updates };
    if (updates.price !== undefined) updateData.price = Number(updates.price);
    if (updates.stock !== undefined) updateData.stock = Number(updates.stock);
    
    const [updated] = await db.update(products)
      .set(updateData)
      .where(eq(products.id, id))
      .returning();
    if (!updated) throw new Error(`Product ${id} not found`);
    return updated;
  }

  async deleteProduct(id: number): Promise<void> {
    await db.delete(products).where(eq(products.id, id));
  }

  // Admin: Orders
  async getAllOrders(): Promise<Order[]> {
    const allOrders = await db.select().from(orders);
    return allOrders;
  }

  async updateOrderStatus(id: number, status: string): Promise<Order> {
    const [updated] = await db.update(orders)
      .set({ status })
      .where(eq(orders.id, id))
      .returning();
    if (!updated) throw new Error(`Order ${id} not found`);
    return updated;
  }

  // Messages
  async getMessages(userId: string): Promise<Message[]> {
    return await db.select().from(messages).where(eq(messages.userId, userId));
  }

  async createMessage(userId: string, message: CreateMessageRequest): Promise<Message> {
    const [msg] = await db.insert(messages).values({
      userId,
      content: message.content,
      sender: 'user'
    }).returning();
    return msg;
  }

  // User Profile - Get user from schema table (has profile fields)
  async getUserProfile(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return user;
  }

  // User Profile - Update user in schema table
  async updateUserProfile(id: string, updates: UpdateUserRequest): Promise<User> {
    const [user] = await db.update(users)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();
    if (!user) throw new Error("User not found");
    return user;
  }

  // Admin: Users
  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async updateUserRole(userId: string, role: string): Promise<User> {
    const [updated] = await db.update(users)
      .set({ updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (!updated) throw new Error(`User ${userId} not found`);
    return updated;
  }
}

export const storage = new DatabaseStorage();
