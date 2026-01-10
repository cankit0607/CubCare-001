import type { Request, Response, NextFunction, RequestHandler } from "express";
import { db as firestore } from "../db";
import { storage } from "../storage";

/**
 * Middleware to verify user is admin
 * Checks Firestore users/{uid}.role === "admin"
 */
export const requireAdmin: RequestHandler = async (req: any, res: Response, next: NextFunction) => {
  try {
    const firebaseUid = req.headers["x-firebase-uid"] as string | undefined;
    const authHeader = req.headers.authorization;
    
    // Extract Firebase UID from header or token
    let userId: string | undefined = firebaseUid;
    
    if (!userId && authHeader?.startsWith("Bearer ")) {
      // If Firebase ID token is provided, we'd need to verify it
      // For now, rely on x-firebase-uid header
      return res.status(401).json({ message: "Admin authentication required" });
    }

    if (!userId) {
      return res.status(401).json({ message: "Admin authentication required" });
    }

    // Check if user is admin by querying Firestore
    // Note: Role is stored in Firestore, not PostgreSQL
    try {
      // Try to get user role from Firestore
      const adminCheck = await checkAdminRole(userId);
      
      if (!adminCheck) {
        return res.status(403).json({ message: "Admin access required" });
      }

      // Attach admin info to request
      req.adminUserId = userId;
      next();
    } catch (error: any) {
      console.error("Error checking admin status:", error);
      return res.status(403).json({ message: "Admin access required" });
    }
  } catch (error) {
    return res.status(401).json({ message: "Authentication failed" });
  }
};

/**
 * Check if user has admin role
 * Checks Firestore users/{uid}.role === "admin"
 */
async function checkAdminRole(userId: string): Promise<boolean> {
  try {
    // For now, we'll check both Firestore and PostgreSQL
    // Role should be in Firestore users collection
    const { db } = await import("../../client/src/lib/firebase").catch(() => ({ db: null }));
    
    if (db) {
      const { doc, getDoc } = await import("firebase/firestore");
      const userDoc = await getDoc(doc(db as any, "users", userId));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        return userData.role === "admin";
      }
    }
    
    // Fallback: Check PostgreSQL (though role is typically in Firestore)
    const user = await storage.getUser(userId);
    return false; // PostgreSQL doesn't have role field, so always false
    
  } catch (error) {
    console.error("Error checking admin role:", error);
    return false;
  }
}


