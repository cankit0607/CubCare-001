import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { generateInvoicePDF } from "./invoice";
import { handleBotReply } from "./ai-bot";

admin.initializeApp();

/**
 * Generate invoice PDF when order status changes to DELIVERED
 */
export const onOrderDelivered = functions.firestore
  .document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const orderId = context.params.orderId;

    // Only generate invoice when status changes to DELIVERED
    if (before.status !== "DELIVERED" && after.status === "DELIVERED") {
      try {
        const invoiceUrl = await generateInvoicePDF(orderId, after);
        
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
      } catch (error: any) {
        console.error(`Error generating invoice for order ${orderId}:`, error);
        throw new functions.https.HttpsError(
          "internal",
          "Failed to generate invoice",
          error.message
        );
      }
    }

    return null;
  });

/**
 * Calculate analytics and cache them
 */
export const calculateAnalytics = functions.pubsub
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
      const orders = ordersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Calculate metrics
      const totalRevenue = orders
        .filter((o: any) => o.status === "DELIVERED")
        .reduce((sum: number, o: any) => sum + (Number(o.totalAmount) || 0), 0);

      const ordersToday = orders.filter((o: any) => {
        const createdAt = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
        return createdAt >= startOfDay;
      }).length;

      const ordersThisMonth = orders.filter((o: any) => {
        const createdAt = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
        return createdAt >= startOfMonth;
      }).length;

      const totalGST = orders
        .filter((o: any) => o.status === "DELIVERED" && o.gst)
        .reduce((sum: number, o: any) => sum + (Number(o.gst?.totalGst) || 0), 0);

      // Get unique customers
      const userIds = new Set(orders.map((o: any) => o.userId));
      const totalCustomers = userIds.size;

      // Repeat customers (more than 1 order)
      const customerOrderCounts = new Map<string, number>();
      orders.forEach((o: any) => {
        const count = customerOrderCounts.get(o.userId) || 0;
        customerOrderCounts.set(o.userId, count + 1);
      });
      const repeatCustomers = Array.from(customerOrderCounts.values())
        .filter(count => count > 1).length;

      // Average order value
      const deliveredOrders = orders.filter((o: any) => o.status === "DELIVERED");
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
    } catch (error: any) {
      console.error("Error calculating analytics:", error);
      throw error;
    }
  });

/**
 * Send notification to admin when new user message arrives
 * (Separate from bot reply - runs immediately)
 */
export const notifyAdminOnNewMessage = functions.firestore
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
      const userName = chatData?.userName || chatData?.userEmail || "User";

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
    } catch (error: any) {
      console.error("Error sending notification:", error);
      return null;
    }
  });

/**
 * AI Bot Auto-Reply - Triggers on new user message
 * Waits 60 seconds for admin reply, then sends bot reply if no admin response
 */
export const aiBotAutoReply = functions.firestore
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
    const userName = chatData?.userName || chatData?.userEmail || "User";

    // Handle bot reply
    await handleBotReply(chatId, userMessage, userName);

    return null;
  });

/**
 * Auto-close chats that have been inactive for 48 hours
 */
export const autoCloseInactiveChats = functions.pubsub
  .schedule("every 1 hours")
  .onRun(async (context) => {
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
        const updatedAt = chatData.updatedAt?.toDate 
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
    } catch (error: any) {
      console.error("Error auto-closing chats:", error);
      throw error;
    }
  });
