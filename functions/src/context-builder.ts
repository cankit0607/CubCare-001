import * as admin from "firebase-admin";

const db = admin.firestore();

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  ageGroup?: string;
  stock?: number;
  description?: string;
}

interface Order {
  id: string;
  userId: string;
  items: any[];
  status: string;
  createdAt: admin.firestore.Timestamp;
  totalAmount?: number;
  trackingId?: string;
}

interface Policies {
  shippingPolicy?: string;
  returnPolicy?: string;
  refundPolicy?: string;
}

interface ContextData {
  userOrders: Order[];
  products: Product[];
  policies: Policies | null;
  userInfo?: {
    name: string;
    email: string;
  };
}

/**
 * Extract keywords from user message to determine what data to fetch
 */
function extractKeywords(message: string): {
  mentionsOrder: boolean;
  mentionsProduct: boolean;
  mentionsRefund: boolean;
  mentionsReturn: boolean;
  mentionsShipping: boolean;
  productKeywords: string[];
} {
  const lowerMessage = message.toLowerCase();
  
  const orderKeywords = ["order", "ordered", "purchase", "buy", "bought", "track", "tracking", "delivery", "delivered", "ship", "shipped"];
  const productKeywords = ["product", "item", "toy", "clothing", "accessory", "price", "cost", "available", "stock"];
  const refundKeywords = ["refund", "money back", "return money", "cancel order"];
  const returnKeywords = ["return", "send back", "exchange", "replace"];
  const shippingKeywords = ["shipping", "delivery", "arrive", "eta", "when", "how long"];
  
  // Extract product names/categories from message
  const productNames = [
    "toy", "toys", "doll", "car", "clothing", "clothes", "shirt", "dress", "pants",
    "accessory", "accessories", "shoes", "bag", "hat"
  ];
  
  const foundProductKeywords = productNames.filter(keyword => 
    lowerMessage.includes(keyword)
  );

  return {
    mentionsOrder: orderKeywords.some(keyword => lowerMessage.includes(keyword)),
    mentionsProduct: productKeywords.some(keyword => lowerMessage.includes(keyword)) || foundProductKeywords.length > 0,
    mentionsRefund: refundKeywords.some(keyword => lowerMessage.includes(keyword)),
    mentionsReturn: returnKeywords.some(keyword => lowerMessage.includes(keyword)),
    mentionsShipping: shippingKeywords.some(keyword => lowerMessage.includes(keyword)),
    productKeywords: foundProductKeywords,
  };
}

/**
 * Fetch user's recent orders
 */
async function fetchUserOrders(userId: string, limit: number = 3): Promise<Order[]> {
  try {
    const ordersRef = db.collection("orders");
    const ordersSnapshot = await ordersRef
      .where("userId", "==", userId)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    return ordersSnapshot.docs.map((doc: admin.firestore.QueryDocumentSnapshot) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt,
    })) as Order[];
  } catch (error) {
    console.error("Error fetching user orders:", error);
    return [];
  }
}

/**
 * Fetch products matching keywords
 */
async function fetchRelevantProducts(
  keywords: string[],
  message: string,
  limit: number = 5
): Promise<Product[]> {
  try {
    // Try to find products by name first
    const lowerMessage = message.toLowerCase();
    const productsRef = db.collection("products");
    let productsSnapshot;

    // Search by category
    const categories = ["toys", "clothing", "accessories"];
    const foundCategory = categories.find(cat => lowerMessage.includes(cat));
    
    if (foundCategory) {
      productsSnapshot = await productsRef
        .where("category", "==", foundCategory)
        .limit(limit)
        .get();
    } else {
      // Get all products and filter client-side (Firestore doesn't support full-text search)
      productsSnapshot = await productsRef.limit(20).get();
    }

    const allProducts = productsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as Product[];

    // Filter products that match keywords in message
    if (keywords.length > 0 || lowerMessage.length > 0) {
      return allProducts.filter(product => {
        const productText = `${product.name} ${product.category} ${product.description || ""}`.toLowerCase();
        return keywords.some(keyword => productText.includes(keyword)) ||
               keywords.some(keyword => lowerMessage.includes(keyword));
      }).slice(0, limit);
    }

    return allProducts.slice(0, limit);
  } catch (error) {
    console.error("Error fetching products:", error);
    return [];
  }
}

/**
 * Fetch store policies
 */
async function fetchPolicies(): Promise<Policies | null> {
  try {
    const policiesDoc = await db.collection("policies").doc("store").get();
    if (policiesDoc.exists) {
      return policiesDoc.data() as Policies;
    }
    return null;
  } catch (error) {
    console.error("Error fetching policies:", error);
    return null;
  }
}

/**
 * Fetch user info
 */
async function fetchUserInfo(userId: string): Promise<{ name: string; email: string } | undefined> {
  try {
    const userDoc = await db.collection("users").doc(userId).get();
    if (userDoc.exists) {
      const data = userDoc.data();
      return {
        name: data?.displayName || data?.name || data?.email || "Customer",
        email: data?.email || "",
      };
    }
    return undefined;
  } catch (error) {
    console.error("Error fetching user info:", error);
    return undefined;
  }
}

/**
 * Calculate shipping ETA based on order creation date and shipping policy
 */
function calculateETA(order: Order): string {
  if (!order.createdAt) return "Unknown";
  
  const orderDate = order.createdAt.toDate();
  const now = new Date();
  const daysSinceOrder = Math.floor((now.getTime() - orderDate.getTime()) / (1000 * 60 * 60 * 24));
  
  // Default shipping times (can be customized in policies)
  if (order.status === "PLACED" || order.status === "CONFIRMED") {
    return `Expected to ship within 1-2 business days`;
  } else if (order.status === "SHIPPED") {
    return `Shipped ${daysSinceOrder} day${daysSinceOrder !== 1 ? "s" : ""} ago. Expected delivery: 3-5 business days`;
  } else if (order.status === "OUT_FOR_DELIVERY") {
    return `Out for delivery today!`;
  } else if (order.status === "DELIVERED") {
    return `Delivered on ${orderDate.toLocaleDateString()}`;
  }
  
  return "Processing";
}

/**
 * Build context string for AI prompt
 */
function buildContextString(data: ContextData, userMessage: string): string {
  let context = `You are CubCare's AI customer support assistant. CubCare is a premium kids' lifestyle brand offering clothing, toys, and accessories for children aged 0-10 years.\n\n`;

  // Add user info
  if (data.userInfo) {
    context += `Customer: ${data.userInfo.name} (${data.userInfo.email})\n\n`;
  }

  // Add orders if relevant
  if (data.userOrders.length > 0) {
    context += `RECENT ORDERS:\n`;
    data.userOrders.forEach(order => {
      const orderDate = order.createdAt?.toDate ? order.createdAt.toDate().toLocaleDateString() : "Unknown";
      const itemsSummary = order.items?.map((item: any) => `${item.name || item.productName} (x${item.quantity || 1})`).join(", ") || "Unknown items";
      const total = order.totalAmount ? `₹${(order.totalAmount / 100).toFixed(2)}` : "Unknown";
      const eta = calculateETA(order);
      
      context += `- Order #${order.id.slice(0, 8)}: ${itemsSummary}\n`;
      context += `  Status: ${order.status}\n`;
      context += `  Order Date: ${orderDate}\n`;
      context += `  Total: ${total}\n`;
      context += `  ETA: ${eta}\n`;
      if (order.trackingId) {
        context += `  Tracking ID: ${order.trackingId}\n`;
      }
      context += `\n`;
    });
  }

  // Add products if relevant
  if (data.products.length > 0) {
    context += `AVAILABLE PRODUCTS:\n`;
    data.products.forEach(product => {
      const price = product.price ? `₹${(product.price / 100).toFixed(2)}` : "Price on request";
      const stock = product.stock !== undefined ? (product.stock > 0 ? `In Stock (${product.stock} available)` : "Out of Stock") : "Stock status unknown";
      const ageGroup = product.ageGroup || "All ages";
      
      context += `- ${product.name} (${product.category})\n`;
      context += `  Price: ${price}\n`;
      context += `  Age Group: ${ageGroup}\n`;
      context += `  Stock: ${stock}\n`;
      if (product.description) {
        context += `  Description: ${product.description.slice(0, 100)}...\n`;
      }
      context += `\n`;
    });
  }

  // Add policies if relevant
  if (data.policies) {
    context += `STORE POLICIES:\n`;
    if (data.policies.shippingPolicy) {
      context += `Shipping: ${data.policies.shippingPolicy}\n`;
    }
    if (data.policies.returnPolicy) {
      context += `Returns: ${data.policies.returnPolicy}\n`;
    }
    if (data.policies.refundPolicy) {
      context += `Refunds: ${data.policies.refundPolicy}\n`;
    }
    context += `\n`;
  }

  context += `INSTRUCTIONS:\n`;
  context += `- Answer ONLY using the data provided above\n`;
  context += `- If information is missing, say: "Let me connect you with our support team 👩‍💼"\n`;
  context += `- Be friendly, short, and helpful\n`;
  context += `- Never promise refunds or cancellations - always defer to support team for those\n`;
  context += `- For order cancellations, only allow if status is "PLACED" or "CONFIRMED"\n`;
  context += `- If you're not confident about the answer, escalate to human support\n`;
  context += `- Use the customer's name if available\n`;

  return context;
}

/**
 * Main function to build context for AI
 */
export async function buildContext(userId: string, userMessage: string): Promise<{
  contextString: string;
  contextData: ContextData;
}> {
  const keywords = extractKeywords(userMessage);
  
  // Fetch data in parallel
  const [orders, products, policies, userInfo] = await Promise.all([
    keywords.mentionsOrder ? fetchUserOrders(userId, 3) : Promise.resolve([]),
    keywords.mentionsProduct ? fetchRelevantProducts(keywords.productKeywords, userMessage, 5) : Promise.resolve([]),
    (keywords.mentionsRefund || keywords.mentionsReturn || keywords.mentionsShipping) ? fetchPolicies() : Promise.resolve(null),
    fetchUserInfo(userId),
  ]);

  const contextData: ContextData = {
    userOrders: orders,
    products,
    policies,
    userInfo,
  };

  const contextString = buildContextString(contextData, userMessage);

  return {
    contextString,
    contextData,
  };
}

