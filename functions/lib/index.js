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
exports.autoCloseInactiveChats = exports.aiBotAutoReply = exports.notifyAdminOnNewMessage = exports.calculateAnalytics = exports.onOrderDelivered = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const invoice_1 = require("./invoice");
const ai_bot_1 = require("./ai-bot");
admin.initializeApp();
/**
 * Generate invoice PDF when order status changes to DELIVERED
 */
exports.onOrderDelivered = functions.firestore
    .document("orders/{orderId}")
    .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const orderId = context.params.orderId;
    // Only generate invoice when status changes to DELIVERED
    if (before.status !== "DELIVERED" && after.status === "DELIVERED") {
        try {
            const invoiceUrl = await (0, invoice_1.generateInvoicePDF)(orderId, after);
            // Update order with invoice URL
            await admin.firestore()
                .collection("orders")
                .doc(orderId)
                .update({
                invoiceUrl,
                invoiceGeneratedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            console.log(`Invoice generated for order ${orderId}: ${invoiceUrl}`);
            return { success: true, invoiceUrl };
        }
        catch (error) {
            console.error(`Error generating invoice for order ${orderId}:`, error);
            throw new functions.https.HttpsError("internal", "Failed to generate invoice", error.message);
        }
    }
    return null;
});
/**
 * Calculate analytics and cache them
 */
exports.calculateAnalytics = functions.pubsub
    .schedule("every 15 minutes")
    .onRun(async (context) => {
    try {
        const db = admin.firestore();
        const now = admin.firestore.Timestamp.now();
        const startOfDay = new Date(now.toDate());
        startOfDay.setHours(0, 0, 0, 0);
        const startOfMonth = new Date(now.toDate());
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);
        // Get all orders
        const ordersSnapshot = await db.collection("orders").get();
        const orders = ordersSnapshot.docs.map(doc => (Object.assign({ id: doc.id }, doc.data())));
        // Calculate metrics
        const totalRevenue = orders
            .filter((o) => o.status === "DELIVERED")
            .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
        const ordersToday = orders.filter((o) => {
            var _a;
            const createdAt = ((_a = o.createdAt) === null || _a === void 0 ? void 0 : _a.toDate) ? o.createdAt.toDate() : new Date(o.createdAt);
            return createdAt >= startOfDay;
        }).length;
        const ordersThisMonth = orders.filter((o) => {
            var _a;
            const createdAt = ((_a = o.createdAt) === null || _a === void 0 ? void 0 : _a.toDate) ? o.createdAt.toDate() : new Date(o.createdAt);
            return createdAt >= startOfMonth;
        }).length;
        const totalGST = orders
            .filter((o) => o.status === "DELIVERED" && o.gst)
            .reduce((sum, o) => { var _a; return sum + (Number((_a = o.gst) === null || _a === void 0 ? void 0 : _a.totalGst) || 0); }, 0);
        // Get unique customers
        const userIds = new Set(orders.map((o) => o.userId));
        const totalCustomers = userIds.size;
        // Repeat customers (more than 1 order)
        const customerOrderCounts = new Map();
        orders.forEach((o) => {
            const count = customerOrderCounts.get(o.userId) || 0;
            customerOrderCounts.set(o.userId, count + 1);
        });
        const repeatCustomers = Array.from(customerOrderCounts.values())
            .filter(count => count > 1).length;
        // Average order value
        const deliveredOrders = orders.filter((o) => o.status === "DELIVERED");
        const avgOrderValue = deliveredOrders.length > 0
            ? totalRevenue / deliveredOrders.length
            : 0;
        // Save analytics
        const analyticsData = {
            totalRevenue,
            ordersToday,
            ordersThisMonth,
            totalGST,
            totalCustomers,
            repeatCustomers,
            avgOrderValue,
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        };
        await db.collection("analytics").doc("summary").set(analyticsData, { merge: true });
        console.log("Analytics calculated:", analyticsData);
        return { success: true };
    }
    catch (error) {
        console.error("Error calculating analytics:", error);
        throw error;
    }
});
/**
 * Send notification to admin when new user message arrives
 * (Separate from bot reply - runs immediately)
 */
exports.notifyAdminOnNewMessage = functions.firestore
    .document("supportChats/{chatId}/messages/{messageId}")
    .onCreate(async (snap, context) => {
    const messageData = snap.data();
    const chatId = context.params.chatId;
    // Only notify for user messages
    if (messageData.senderRole !== "user") {
        return null;
    }
    try {
        // Get chat document to fetch user info
        const chatDoc = await admin.firestore()
            .collection("supportChats")
            .doc(chatId)
            .get();
        if (!chatDoc.exists) {
            return null;
        }
        const chatData = chatDoc.data();
        const userName = (chatData === null || chatData === void 0 ? void 0 : chatData.userName) || (chatData === null || chatData === void 0 ? void 0 : chatData.userEmail) || "User";
        // Increment unread count
        await admin.firestore()
            .collection("supportChats")
            .doc(chatId)
            .update({
            unreadCount: admin.firestore.FieldValue.increment(1),
            updatedAt: admin.firestore.Timestamp.now(),
        });
        // Find all admin users
        const usersSnapshot = await admin.firestore()
            .collection("users")
            .where("role", "==", "admin")
            .get();
        // Send notifications to all admins
        // Note: For production, you'd integrate with FCM here
        // For now, we'll just log it
        console.log(`📧 New message from ${userName}: ${messageData.text || "[File]"}`);
        // TODO: Implement FCM push notifications
        // const adminTokens = usersSnapshot.docs.map(doc => doc.data().fcmToken).filter(Boolean);
        // if (adminTokens.length > 0) {
        //   await admin.messaging().sendMulticast({
        //     tokens: adminTokens,
        //     notification: {
        //       title: "New Support Message",
        //       body: `${userName}: ${messageData.text || "Sent a file"}`,
        //     },
        //   });
        // }
        return { success: true };
    }
    catch (error) {
        console.error("Error sending notification:", error);
        return null;
    }
});
/**
 * AI Bot Auto-Reply - Triggers on new user message
 * Waits 60 seconds for admin reply, then sends bot reply if no admin response
 */
exports.aiBotAutoReply = functions.firestore
    .document("supportChats/{chatId}/messages/{messageId}")
    .onCreate(async (snap, context) => {
    const messageData = snap.data();
    const chatId = context.params.chatId;
    // Only respond to user messages (not admin or bot)
    if (messageData.senderRole !== "user") {
        return null;
    }
    const userMessage = messageData.text || messageData.message || "";
    if (!userMessage) {
        return null; // No text message, skip bot reply
    }
    // Wait 60 seconds to see if admin replies
    await new Promise(resolve => setTimeout(resolve, 60000));
    // Check again if admin replied during wait time
    const messagesRef = admin.firestore()
        .collection("supportChats")
        .doc(chatId)
        .collection("messages");
    const recentAdminMessages = await messagesRef
        .where("senderRole", "==", "admin")
        .where("createdAt", ">", snap.data().createdAt)
        .get();
    // If admin replied during wait time, don't send bot reply
    if (!recentAdminMessages.empty) {
        console.log(`Admin replied to chat ${chatId} within 60s - skipping bot reply`);
        return null;
    }
    // Get chat document for user info
    const chatDoc = await admin.firestore()
        .collection("supportChats")
        .doc(chatId)
        .get();
    if (!chatDoc.exists) {
        return null;
    }
    const chatData = chatDoc.data();
    const userName = (chatData === null || chatData === void 0 ? void 0 : chatData.userName) || (chatData === null || chatData === void 0 ? void 0 : chatData.userEmail) || "User";
    // Handle bot reply
    await (0, ai_bot_1.handleBotReply)(chatId, userMessage, userName);
    return null;
});
/**
 * Auto-close chats that have been inactive for 48 hours
 */
exports.autoCloseInactiveChats = functions.pubsub
    .schedule("every 1 hours")
    .onRun(async (context) => {
    var _a;
    try {
        const db = admin.firestore();
        const now = admin.firestore.Timestamp.now();
        const fortyEightHoursAgo = new Date(now.toDate().getTime() - 48 * 60 * 60 * 1000);
        // Get all open chats
        const chatsSnapshot = await db.collection("supportChats")
            .where("status", "==", "open")
            .get();
        const batch = db.batch();
        let closedCount = 0;
        for (const chatDoc of chatsSnapshot.docs) {
            const chatData = chatDoc.data();
            const updatedAt = ((_a = chatData.updatedAt) === null || _a === void 0 ? void 0 : _a.toDate)
                ? chatData.updatedAt.toDate()
                : new Date(chatData.updatedAt);
            // If last activity was more than 48 hours ago, close the chat
            if (updatedAt < fortyEightHoursAgo) {
                batch.update(chatDoc.ref, {
                    status: "closed",
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                });
                closedCount++;
            }
        }
        if (closedCount > 0) {
            await batch.commit();
            console.log(`Auto-closed ${closedCount} inactive chats`);
        }
        return { success: true, closedCount };
    }
    catch (error) {
        console.error("Error auto-closing chats:", error);
        throw error;
    }
});
//# sourceMappingURL=index.js.map