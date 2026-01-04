import { db } from "./db";
import { users, products, orders, orderItems, messages } from "@shared/schema";
import { eq } from "drizzle-orm";
import type { User, InsertUser, Product, Order, OrderItem, Message, UpdateUserRequest, CreateMessageRequest, OrderWithItems } from "@shared/schema";
import { authStorage, type IAuthStorage } from "./replit_integrations/auth/storage";

export interface IStorage extends IAuthStorage {
  // Products
  getProducts(category?: string): Promise<Product[]>;
  getProduct(id: number): Promise<Product | undefined>;
  
  // Orders
  getOrders(userId: number): Promise<Order[]>;
  getOrder(id: number): Promise<OrderWithItems | undefined>;
  createOrder(userId: number, items: { productId: number; quantity: number }[]): Promise<Order>;
  
  // Messages
  getMessages(userId: number): Promise<Message[]>;
  createMessage(userId: number, message: CreateMessageRequest): Promise<Message>;

  // User Profile
  updateUserProfile(id: number, updates: UpdateUserRequest): Promise<User>;
  getUserByAuthId(authId: string): Promise<User | undefined>;
}

export class DatabaseStorage implements IStorage {
  // Re-export auth storage methods
  getUser = authStorage.getUser.bind(authStorage);
  upsertUser = authStorage.upsertUser.bind(authStorage);

  // Helper to get local user ID from auth ID (sub)
  async getUserByAuthId(authId: string): Promise<User | undefined> {
    // This assumes the auth ID is stored in the `username` field for simplicity in this integration,
    // or we could add an `authId` column to the users table. 
    // For now, let's assume `username` stores the auth ID (sub).
    const [user] = await db.select().from(users).where(eq(users.username, authId));
    return user;
  }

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
  async getOrders(userId: number): Promise<Order[]> {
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

  async createOrder(userId: number, items: { productId: number; quantity: number }[]): Promise<Order> {
    // Calculate total and verify stock (simplified)
    let total = 0;
    const orderItemData: any[] = [];

    for (const item of items) {
      const product = await this.getProduct(item.productId);
      if (!product) throw new Error(`Product ${item.productId} not found`);
      total += product.price * item.quantity;
      orderItemData.push({
        productId: item.productId,
        quantity: item.quantity,
        price: product.price
      });
    }

    // Transaction would be better here
    const [order] = await db.insert(orders).values({
      userId,
      total,
      status: 'pending'
    }).returning();

    for (const item of orderItemData) {
      await db.insert(orderItems).values({
        orderId: order.id,
        ...item
      });
    }

    return order;
  }

  // Messages
  async getMessages(userId: number): Promise<Message[]> {
    return await db.select().from(messages).where(eq(messages.userId, userId));
  }

  async createMessage(userId: number, message: CreateMessageRequest): Promise<Message> {
    const [msg] = await db.insert(messages).values({
      userId,
      content: message.content,
      sender: 'user'
    }).returning();
    return msg;
  }

  // User Profile
  async updateUserProfile(id: number, updates: UpdateUserRequest): Promise<User> {
    const [user] = await db.update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    return user;
  }
}

export const storage = new DatabaseStorage();
