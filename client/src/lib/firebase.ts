// Import the functions you need from the SDKs you need
import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import { getAnalytics, Analytics } from "firebase/analytics";
import { getFirestore, Firestore } from "firebase/firestore";
import { getAuth, Auth, setPersistence, browserLocalPersistence } from "firebase/auth";
import { getStorage, FirebaseStorage } from "firebase/storage";

// Firebase configuration from environment variables
// Fallback to hardcoded values for development (should be moved to .env.local in production)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyB56LNdwAS-34ByUX0hKgEp-OBMbVlnva4",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "cubcare-4d81e.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "cubcare-4d81e",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "cubcare-4d81e.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "914334856632",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:914334856632:web:83682bb2b6934a871f8b4d",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-31CWE9DNNH"
};

// Validate required config values
const requiredConfigKeys: (keyof typeof firebaseConfig)[] = [
  "apiKey",
  "authDomain",
  "projectId",
  "storageBucket",
  "messagingSenderId",
  "appId"
];

const missingKeys = requiredConfigKeys.filter(key => !firebaseConfig[key]);
if (missingKeys.length > 0) {
  console.error("❌ Missing Firebase configuration:", missingKeys);
  console.error("Please set the following environment variables:");
  missingKeys.forEach(key => {
    console.error(`  - VITE_FIREBASE_${key.toUpperCase().replace(/([A-Z])/g, '_$1')}`);
  });
}

// Initialize Firebase - prevent duplicate initialization
let app: FirebaseApp | null = null;
let analytics: Analytics | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;
let storage: FirebaseStorage | null = null;

try {
  // Check if Firebase app already exists
  const existingApps = getApps();
  if (existingApps.length > 0) {
    app = existingApps[0];
    console.log("✅ Using existing Firebase app");
  } else {
    app = initializeApp(firebaseConfig);
    console.log("✅ Firebase app initialized");
  }

  // Initialize Analytics (browser only)
  if (typeof window !== "undefined") {
    try {
      analytics = getAnalytics(app);
      console.log("✅ Firebase Analytics initialized");
    } catch (error: any) {
      // Analytics may fail if already initialized
      if (error.code !== "already-initialized") {
        console.warn("⚠️ Firebase Analytics initialization failed:", error.message);
      }
    }
  }

  // Initialize Firestore
  try {
    db = getFirestore(app);
    console.log("✅ Firestore initialized");
  } catch (error: any) {
    console.error("❌ Firebase Firestore initialization failed:", error.message);
    console.error("Please check if Firestore is enabled in Firebase Console:");
    console.error("1. Go to Firebase Console → Firestore Database");
    console.error("2. Create database if it doesn't exist");
    console.error("3. Set security rules to allow writes (or start in test mode)");
  }

  // Initialize Authentication
  try {
    auth = getAuth(app);
    
    // Set persistence to LOCAL (persists across sessions) - must be done immediately
    if (auth && typeof window !== "undefined") {
      // Set persistence immediately to ensure session persists
      setPersistence(auth, browserLocalPersistence)
        .then(() => {
          console.log("✅ Auth persistence set to browserLocalPersistence");
        })
        .catch((error: any) => {
          console.warn("⚠️ Failed to set auth persistence:", error.message);
        });
    }
    console.log("✅ Firebase Authentication initialized with local persistence");
  } catch (error: any) {
    console.error("❌ Firebase Authentication initialization failed:", error.message);
  }

  // Initialize Storage
  try {
    storage = getStorage(app);
    console.log("✅ Firebase Storage initialized");
  } catch (error: any) {
    console.error("❌ Firebase Storage initialization failed:", error.message);
    console.error("Please check if Storage is enabled in Firebase Console");
  }

  console.log("✅ Firebase initialization complete");
} catch (error: any) {
  console.error("❌ Firebase initialization failed:", error.message);
  console.error("Please check your Firebase configuration and ensure:");
  console.error("1. Firebase Authentication is enabled in Firebase Console");
  console.error("2. Email/Password sign-in method is enabled");
  console.error("3. Authorized domains include 'localhost' and '127.0.0.1'");
  console.error("4. Firestore Database is enabled");
  console.error("5. Firebase Storage is enabled");
}

export { app, analytics, db, auth, storage };
export default app;
