import * as admin from "firebase-admin";
import * as functions from "firebase-functions";
import OpenAI from "openai";
import { buildContext } from "./context-builder";

const db = admin.firestore();

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 
          (typeof functions !== "undefined" ? functions.config()?.openai?.api_key : undefined) ||
          "",
});

interface BotConfig {
  enabled: boolean;
  maxRepliesPerChat: number;
  confidenceThreshold: number;
  adminInactivitySeconds: number;
}

const DEFAULT_CONFIG: BotConfig = {
  enabled: true,
  maxRepliesPerChat: 3,
  confidenceThreshold: 0.5,
  adminInactivitySeconds: 60,
};

/**
 * Get bot configuration for a chat
 */
async function getBotConfig(chatId: string): Promise<BotConfig> {
  try {
    const configDoc = await db.collection("botConfig").doc("global").get();
    if (configDoc.exists) {
      return { ...DEFAULT_CONFIG, ...configDoc.data() };
    }
    return DEFAULT_CONFIG;
  } catch (error) {
    console.error("Error fetching bot config:", error);
    return DEFAULT_CONFIG;
  }
}

/**
 * Check if admin is active in a chat (replied within threshold)
 */
async function isAdminActive(chatId: string, thresholdSeconds: number): Promise<boolean> {
  try {
    const messagesRef = db
      .collection("supportChats")
      .doc(chatId)
      .collection("messages");
    
    const recentMessages = await messagesRef
      .where("senderRole", "in", ["admin", "bot"])
      .orderBy("createdAt", "desc")
      .limit(1)
      .get();

    if (recentMessages.empty) {
      return false; // No admin messages yet
    }

    const lastAdminMessage = recentMessages.docs[0].data();
    const lastAdminTime = lastAdminMessage.createdAt?.toDate 
      ? lastAdminMessage.createdAt.toDate()
      : new Date(lastAdminMessage.createdAt);

    const now = new Date();
    const secondsSinceLastAdmin = (now.getTime() - lastAdminTime.getTime()) / 1000;

    return secondsSinceLastAdmin < thresholdSeconds;
  } catch (error) {
    console.error("Error checking admin activity:", error);
    return false; // Default to allowing bot reply on error
  }
}

/**
 * Count bot replies in a chat
 */
async function getBotReplyCount(chatId: string): Promise<number> {
  try {
    const messagesRef = db
      .collection("supportChats")
      .doc(chatId)
      .collection("messages");
    
    const botMessages = await messagesRef
      .where("senderRole", "==", "bot")
      .get();

    return botMessages.size;
  } catch (error) {
    console.error("Error counting bot replies:", error);
    return 0;
  }
}

/**
 * Check if chat is taken over by admin
 */
async function isChatTakenOver(chatId: string): Promise<boolean> {
  try {
    const chatDoc = await db.collection("supportChats").doc(chatId).get();
    if (!chatDoc.exists) return false;
    
    const chatData = chatDoc.data();
    return chatData?.botDisabled === true;
  } catch (error) {
    console.error("Error checking chat takeover:", error);
    return false;
  }
}

/**
 * Get chat context (last few messages)
 */
async function getChatContext(chatId: string, limit: number = 10): Promise<any[]> {
  try {
    const messagesRef = db
      .collection("supportChats")
      .doc(chatId)
      .collection("messages");
    
    const messagesSnapshot = await messagesRef
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    return messagesSnapshot.docs
      .map((doc: admin.firestore.QueryDocumentSnapshot) => ({
        role: doc.data().senderRole === "user" ? "user" : "assistant",
        content: doc.data().text || doc.data().message || "[File]",
      }))
      .reverse(); // Reverse to get chronological order
  } catch (error) {
    console.error("Error fetching chat context:", error);
    return [];
  }
}

/**
 * Store context used for bot reply (for admin debugging)
 */
async function storeContextUsed(chatId: string, messageId: string, contextData: any, confidence: number): Promise<void> {
  try {
    await db
      .collection("supportChats")
      .doc(chatId)
      .collection("messages")
      .doc(messageId)
      .update({
        botContextUsed: contextData,
        botConfidence: confidence,
        botContextTimestamp: admin.firestore.FieldValue.serverTimestamp(),
      });
  } catch (error) {
    console.error("Error storing context used:", error);
    // Non-critical, continue
  }
}

/**
 * Generate AI bot reply using OpenAI with real data context
 */
async function generateBotReply(
  userId: string,
  userMessage: string,
  chatContext: any[],
  userName?: string
): Promise<{ text: string; confidence: number; needsAdmin: boolean; contextData?: any }> {
  // If OpenAI is not configured, return fallback response
  if (!openai) {
    return {
      text: "Hi! 👋 Thanks for reaching out to CubCare! Our support team will get back to you shortly 😊",
      confidence: 0.3,
      needsAdmin: true,
    };
  }

  try {
    // Build context from real Firestore data
    const { contextString, contextData } = await buildContext(userId, userMessage);

    const systemPrompt = `${contextString}

Your tone should be:
- Warm, friendly, and kid-friendly
- Polite and professional
- Concise and helpful (2-3 sentences max)
- Empathetic

CRITICAL RULES:
1. Answer ONLY using the data provided in context above
2. NEVER guess or make up information - if data is missing, say: "Let me connect you with our support team 👩‍💼"
3. NEVER promise specific refund amounts or order changes - always defer to human support
4. For order cancellations, only allow if status is "PLACED" or "CONFIRMED"
5. If you're not confident about an answer (confidence < 0.6), escalate to human support
6. Always end with a friendly emoji when appropriate
7. Use the customer's name if available in context

Respond naturally using ONLY the information provided. If the question requires information not in the context, escalate to support.`;

    const messages: any[] = [
      { role: "system", content: systemPrompt },
      ...chatContext,
      { role: "user", content: userMessage },
    ];

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini", // Using GPT-4o-mini for cost efficiency
      messages: messages as any,
      temperature: 0.7,
      max_tokens: 200,
    });

    const botResponse = completion.choices[0]?.message?.content || 
      "Hi! 👋 Thanks for reaching out to CubCare! I'm here to help 😊";

    // Enhanced confidence scoring
    // Check if response uses real data or just generic response
    const usesRealData = 
      (contextData.userOrders.length > 0 && botResponse.toLowerCase().includes("order")) ||
      (contextData.products.length > 0 && (botResponse.toLowerCase().includes("product") || botResponse.toLowerCase().includes("₹"))) ||
      (contextData.policies && (botResponse.toLowerCase().includes("return") || botResponse.toLowerCase().includes("refund") || botResponse.toLowerCase().includes("shipping")));

    // Lower confidence if response suggests connecting to support
    const suggestsEscalation = 
      botResponse.includes("connect you with") || 
      botResponse.includes("support team") ||
      botResponse.includes("human");

    // Calculate confidence based on data usage and escalation
    let confidence = 0.8; // Default high confidence
    if (suggestsEscalation) {
      confidence = 0.3; // Low confidence - needs admin
    } else if (!usesRealData && (contextData.userOrders.length > 0 || contextData.products.length > 0)) {
      confidence = 0.5; // Medium confidence - might not be using data correctly
    } else if (usesRealData) {
      confidence = 0.85; // High confidence - using real data
    }

    const needsAdmin = confidence < 0.6 || 
                       suggestsEscalation ||
                       (!usesRealData && (contextData.userOrders.length > 0 || contextData.products.length > 0));

    return {
      text: botResponse.trim(),
      confidence,
      needsAdmin,
      contextData: {
        ordersCount: contextData.userOrders.length,
        productsCount: contextData.products.length,
        hasPolicies: !!contextData.policies,
        usesRealData,
      },
    };
  } catch (error: any) {
    console.error("Error generating bot reply:", error);
    
    // Fallback response on error
    return {
      text: "Hi! 👋 Thanks for reaching out to CubCare! I'm here to help 😊 If you need immediate assistance, please let me know and I'll connect you with our support team.",
      confidence: 0.4,
      needsAdmin: true,
    };
  }
}

/**
 * Main function to handle bot reply logic
 */
export async function handleBotReply(chatId: string, userMessage: string, userName?: string): Promise<boolean> {
  try {
    // Get bot configuration
    const config = await getBotConfig(chatId);

    // Check if bot is enabled
    if (!config.enabled) {
      console.log(`Bot disabled for chat ${chatId}`);
      return false;
    }

    // Check if chat is taken over by admin
    if (await isChatTakenOver(chatId)) {
      console.log(`Chat ${chatId} taken over by admin - bot disabled`);
      return false;
    }

    // Check admin activity
    const adminActive = await isAdminActive(chatId, config.adminInactivitySeconds);
    if (adminActive) {
      console.log(`Admin active in chat ${chatId} - bot won't reply`);
      return false;
    }

    // Check bot reply count
    const botReplyCount = await getBotReplyCount(chatId);
    if (botReplyCount >= config.maxRepliesPerChat) {
      console.log(`Max bot replies reached for chat ${chatId}`);
      // Tag chat as needing admin
      await db.collection("supportChats").doc(chatId).update({
        needsAdmin: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return false;
    }

    // Get chat context
    const chatContext = await getChatContext(chatId);

    // Generate bot reply with real data context
    const { text, confidence, needsAdmin, contextData } = await generateBotReply(
      chatId, // userId is same as chatId for support chats
      userMessage,
      chatContext,
      userName
    );

    // Save bot reply to Firestore
    const messagesRef = db
      .collection("supportChats")
      .doc(chatId)
      .collection("messages");

    const botMessageRef = messagesRef.doc();
    await botMessageRef.set({
      text,
      senderRole: "bot",
      senderId: "bot",
      botConfidence: confidence,
      needsAdmin,
      botContextUsed: contextData, // Store context for admin debugging
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      seen: false,
    });

    // Store context used for debugging (async, non-blocking)
    storeContextUsed(chatId, botMessageRef.id, contextData, confidence).catch(console.error);

    // Update chat document
    await db.collection("supportChats").doc(chatId).update({
      lastMessage: text,
      needsAdmin: needsAdmin,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log(`Bot replied to chat ${chatId} with confidence ${confidence}`);
    return true;
  } catch (error: any) {
    console.error(`Error handling bot reply for chat ${chatId}:`, error);
    return false;
  }
}

