"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildContext = buildContext;
const admin = __importStar(require("firebase-admin"));
const db = admin.firestore();
/**
 * Extract keywords from user message to determine what data to fetch
 */
function extractKeywords(message) {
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
    const foundProductKeywords = productNames.filter(keyword => lowerMessage.includes(keyword));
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
async function fetchUserOrders(userId, limit = 3) {
    try {
        const ordersRef = db.collection("orders");
        const ordersSnapshot = await ordersRef
            .where("userId", "==", userId)
            .orderBy("createdAt", "desc")
            .limit(limit)
            .get();
        return ordersSnapshot.docs.map(doc => (Object.assign(Object.assign({ id: doc.id }, doc.data()), { createdAt: doc.data().createdAt })));
    }
    catch (error) {
        console.error("Error fetching user orders:", error);
        return [];
    }
}
/**
 * Fetch products matching keywords
 */
async function fetchRelevantProducts(keywords, message, limit = 5) {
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
        }
        else {
            // Get all products and filter client-side (Firestore doesn't support full-text search)
            productsSnapshot = await productsRef.limit(20).get();
        }
        const allProducts = productsSnapshot.docs.map(doc => (Object.assign({ id: doc.id }, doc.data())));
        // Filter products that match keywords in message
        if (keywords.length > 0 || lowerMessage.length > 0) {
            return allProducts.filter(product => {
                const productText = `${product.name} ${product.category} ${product.description || ""}`.toLowerCase();
                return keywords.some(keyword => productText.includes(keyword)) ||
                    keywords.some(keyword => lowerMessage.includes(keyword));
            }).slice(0, limit);
        }
        return allProducts.slice(0, limit);
    }
    catch (error) {
        console.error("Error fetching products:", error);
        return [];
    }
}
/**
 * Fetch store policies
 */
async function fetchPolicies() {
    try {
        const policiesDoc = await db.collection("policies").doc("store").get();
        if (policiesDoc.exists) {
            return policiesDoc.data();
        }
        return null;
    }
    catch (error) {
        console.error("Error fetching policies:", error);
        return null;
    }
}
/**
 * Fetch user info
 */
async function fetchUserInfo(userId) {
    try {
        const userDoc = await db.collection("users").doc(userId).get();
        if (userDoc.exists) {
            const data = userDoc.data();
            return {
                name: (data === null || data === void 0 ? void 0 : data.displayName) || (data === null || data === void 0 ? void 0 : data.name) || (data === null || data === void 0 ? void 0 : data.email) || "Customer",
                email: (data === null || data === void 0 ? void 0 : data.email) || "",
            };
        }
        return undefined;
    }
    catch (error) {
        console.error("Error fetching user info:", error);
        return undefined;
    }
}
/**
 * Calculate shipping ETA based on order creation date and shipping policy
 */
function calculateETA(order) {
    if (!order.createdAt)
        return "Unknown";
    const orderDate = order.createdAt.toDate();
    const now = new Date();
    const daysSinceOrder = Math.floor((now.getTime() - orderDate.getTime()) / (1000 * 60 * 60 * 24));
    // Default shipping times (can be customized in policies)
    if (order.status === "PLACED" || order.status === "CONFIRMED") {
        return `Expected to ship within 1-2 business days`;
    }
    else if (order.status === "SHIPPED") {
        return `Shipped ${daysSinceOrder} day${daysSinceOrder !== 1 ? "s" : ""} ago. Expected delivery: 3-5 business days`;
    }
    else if (order.status === "OUT_FOR_DELIVERY") {
        return `Out for delivery today!`;
    }
    else if (order.status === "DELIVERED") {
        return `Delivered on ${orderDate.toLocaleDateString()}`;
    }
    return "Processing";
}
/**
 * Build context string for AI prompt
 */
function buildContextString(data, userMessage) {
    let context = `You are CubCare's AI customer support assistant. CubCare is a premium kids' lifestyle brand offering clothing, toys, and accessories for children aged 0-10 years.\n\n`;
    // Add user info
    if (data.userInfo) {
        context += `Customer: ${data.userInfo.name} (${data.userInfo.email})\n\n`;
    }
    // Add orders if relevant
    if (data.userOrders.length > 0) {
        context += `RECENT ORDERS:\n`;
        data.userOrders.forEach(order => {
            var _a, _b;
            const orderDate = ((_a = order.createdAt) === null || _a === void 0 ? void 0 : _a.toDate) ? order.createdAt.toDate().toLocaleDateString() : "Unknown";
            const itemsSummary = ((_b = order.items) === null || _b === void 0 ? void 0 : _b.map((item) => `${item.name || item.productName} (x${item.quantity || 1})`).join(", ")) || "Unknown items";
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
async function buildContext(userId, userMessage) {
    const keywords = extractKeywords(userMessage);
    // Fetch data in parallel
    const [orders, products, policies, userInfo] = await Promise.all([
        keywords.mentionsOrder ? fetchUserOrders(userId, 3) : Promise.resolve([]),
        keywords.mentionsProduct ? fetchRelevantProducts(keywords.productKeywords, userMessage, 5) : Promise.resolve([]),
        (keywords.mentionsRefund || keywords.mentionsReturn || keywords.mentionsShipping) ? fetchPolicies() : Promise.resolve(null),
        fetchUserInfo(userId),
    ]);
    const contextData = {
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
//# sourceMappingURL=context-builder.js.map