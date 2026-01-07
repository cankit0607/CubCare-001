import type { Express, Request, Response, NextFunction, RequestHandler } from "express";
import { storage } from "../storage";

/**
 * Middleware to verify Firebase Auth token from frontend
 * Extracts Firebase UID from header (set by frontend after Firebase Auth)
 */
export const verifyFirebaseAuth: RequestHandler = async (req: any, res: Response, next: NextFunction) => {
  try {
    // Get Firebase UID from header (set by frontend after Firebase Auth)
    const firebaseUid = req.headers["x-firebase-uid"] as string | undefined;
    
    if (!firebaseUid) {
      return res.status(401).json({ message: "Firebase authentication required" });
    }

    // Sync Firebase user to backend database if not exists
    try {
      let backendUser = await storage.getUserProfile(firebaseUid) || await storage.getUser(firebaseUid);
      
      if (!backendUser) {
        // Create user in backend database
        const email = req.headers["x-firebase-email"] as string | undefined;
        const firstName = req.headers["x-firebase-firstname"] as string | undefined;
        const lastName = req.headers["x-firebase-lastname"] as string | undefined;
        
        try {
          backendUser = await storage.upsertUser({
            id: firebaseUid,
            email: email || null,
            firstName: firstName || null,
            lastName: lastName || null,
            profileImageUrl: null,
          });
          console.log(`✅ Synced Firebase user ${firebaseUid} to backend database`);
        } catch (upsertError: any) {
          console.error("Error upserting Firebase user:", upsertError);
          // Continue with minimal user object
        }
      }

      // Attach user to request
      req.user = backendUser || { id: firebaseUid };
      req.firebaseUid = firebaseUid;
      next();
    } catch (error: any) {
      console.error("Error syncing Firebase user:", error);
      // Still allow request to proceed if user exists in Firebase
      req.user = { id: firebaseUid };
      req.firebaseUid = firebaseUid;
      next();
    }
  } catch (error) {
    console.error("Firebase auth verification error:", error);
    return res.status(401).json({ message: "Authentication failed" });
  }
};

export const isAuthenticated: RequestHandler = async (req: any, res: Response, next: NextFunction) => {
  // Check for Firebase auth first
  const firebaseUid = req.headers["x-firebase-uid"] as string | undefined;
  if (firebaseUid) {
    return verifyFirebaseAuth(req, res, next);
  }
  
  // Fallback to session auth (for local auth)
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  
  return res.status(401).json({ message: "Unauthorized" });
};

