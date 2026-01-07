import { useEffect, useState, useRef, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { auth, db } from "@/lib/firebase";
import { User as FirebaseUser, onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

// Hard admin email - ALWAYS admin, cannot be downgraded
const ADMIN_EMAIL = "choudharyankit9952@gmail.com";
const ADMIN_NAME = "Ankit Choudhary";

// Hard admin override - SAFETY OVERRIDE
// This email is ALWAYS admin, even if Firestore fails
function isHardAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

// Helper function to get user-friendly error message
function getAuthErrorMessage(error: any): string {
  if (!error?.code) return error?.message || "An error occurred";
  
  const errorMessages: Record<string, string> = {
    "auth/user-not-found": "No account found with this email.",
    "auth/wrong-password": "Incorrect password.",
    "auth/invalid-email": "Invalid email address.",
    "auth/user-disabled": "This account has been disabled.",
    "auth/too-many-requests": "Too many failed attempts. Please try again later.",
    "auth/network-request-failed": "Network error. Please check your connection.",
    "auth/invalid-credential": "Invalid email or password.",
  };
  
  return errorMessages[error.code] || error.message || "An error occurred";
}

interface User {
  uid: string;
  email: string | null;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  avatarUrl?: string | null;
  photoURL?: string | null;
  role?: "user" | "admin";
  [key: string]: any;
}

async function fetchUserData(firebaseUser: FirebaseUser): Promise<User | null> {
  if (!firebaseUser) return null;
  
  try {
    // Get additional user data from Firestore if db is available
    if (db) {
      try {
        const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          return {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            ...userData,
          };
        }
      } catch (firestoreError: any) {
        // Handle Firestore errors gracefully
        if (firestoreError.code === "permission-denied") {
          console.warn("⚠️ Firestore permission denied. Check security rules.");
        } else {
          console.warn("⚠️ Firestore read error:", firestoreError.message);
        }
        // Continue with basic user data
      }
    }
    
    // Return basic user data if Firestore is not available or read fails
    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
    };
  } catch (error: any) {
    console.error("Error fetching user data:", error?.message || error);
    // Always return basic user data even if Firestore fails
    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
    };
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userRole, setUserRole] = useState<"user" | "admin" | null>(null);
  const queryClient = useQueryClient();
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);
  const initRef = useRef(false);

  useEffect(() => {
    // Only initialize once
    if (initRef.current) return;
    initRef.current = true;
    
    mountedRef.current = true;
    
    if (!auth) {
      setIsLoading(false);
      setUser(null);
      return;
    }

    // Set initial loading state
    setIsLoading(true);

    // Set up auth state listener - runs only once on mount
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!mountedRef.current) return;
      
      if (firebaseUser) {
        // Set user immediately with basic data (no Firestore fetch blocking)
        const basicUser: User = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
        };
        
        setUser(basicUser);
        queryClient.setQueryData(["firebase-user"], basicUser);
        setIsLoading(false);
        
        // Fetch full profile in background (non-blocking)
        fetchUserData(firebaseUser).then((userData) => {
          if (mountedRef.current && userData) {
              // Only update if user data actually changed
            setUser((prevUser) => {
              if (prevUser?.uid === userData.uid && JSON.stringify(prevUser) === JSON.stringify(userData)) {
                return prevUser;
              }
              // Ensure avatarUrl and photoURL are synced
              return {
                ...userData,
                avatarUrl: userData.avatarUrl || userData.photoURL || prevUser?.avatarUrl || prevUser?.photoURL,
                photoURL: userData.avatarUrl || userData.photoURL || prevUser?.avatarUrl || prevUser?.photoURL,
              };
            });
            queryClient.setQueryData(["firebase-user"], userData);
          }
        }).catch(() => {
          // Ignore - user is already set with basic data
        });

        // HARD ADMIN OVERRIDE - Check email first (before Firestore)
        const isHardAdmin = isHardAdminEmail(firebaseUser.email);
        
        // Ensure Firestore user document exists and fetch role (in background)
        if (db) {
          (async () => {
            try {
              const { doc: firestoreDoc, setDoc, getDoc, serverTimestamp } = await import("firebase/firestore");
              const { isAdminEmail } = await import("@/lib/admin-emails");
              const userDocRef = firestoreDoc(db, "users", firebaseUser.uid);
              
              const userDoc = await getDoc(userDocRef);
              
              // DETERMINE ROLE: Hard admin override > Firestore > email list > default user
              let role: "user" | "admin" = "user";
              let userName: string | null = null;
              
              if (isHardAdmin) {
                // HARD ADMIN OVERRIDE - ALWAYS admin, cannot be downgraded
                role = "admin";
                userName = ADMIN_NAME;
              } else if (userDoc.exists()) {
                // Load existing role from Firestore
                const userData = userDoc.data();
                
                // If already admin in Firestore, keep admin (prevent downgrade)
                if (userData.role === "admin" || userData.isAdmin === true) {
                  role = "admin";
                } else if (isAdminEmail(firebaseUser.email)) {
                  // Email in admin list - upgrade to admin
                  role = "admin";
                } else {
                  role = "user";
                }
                
                userName = userData.name || firebaseUser.email?.split("@")[0] || null;
              } else {
                // New user - create document
                if (isAdminEmail(firebaseUser.email)) {
                  role = "admin";
                }
                userName = firebaseUser.email?.split("@")[0] || null;
              }
              
              // FORCE ADMIN USER CREATION for hard admin email
              if (isHardAdmin) {
                await setDoc(userDocRef, {
                  uid: firebaseUser.uid,
                  email: firebaseUser.email,
                  name: ADMIN_NAME,
                  role: "admin", // Force admin role
                  avatarUrl: null,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }, { merge: true });
                // Admin user document created/updated
              } else if (!userDoc.exists()) {
                // Create regular user document
                await setDoc(userDocRef, {
                  uid: firebaseUser.uid,
                  email: firebaseUser.email,
                  role,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }, { merge: true });
                // Firestore user document created
              } else if (isAdminEmail(firebaseUser.email) && role !== "admin") {
                // Upgrade to admin if email is in admin list but role is user
                await setDoc(userDocRef, { role: "admin" }, { merge: true }).catch(console.error);
                role = "admin";
              }
              
              // Prevent downgrade for hard admin email
              if (isHardAdmin && role !== "admin") {
                role = "admin";
                await setDoc(userDocRef, { role: "admin", name: ADMIN_NAME }, { merge: true }).catch(console.error);
              }
              
              // Update state
              if (mountedRef.current) {
                setUserRole(role);
                
                // Update user object with role, name, and avatarUrl
                const finalUserData = userDoc.exists() ? userDoc.data() : {};
                setUser((prevUser) => {
                  if (!prevUser) return prevUser;
                  return {
                    ...prevUser,
                    role,
                    name: userName || finalUserData.name || prevUser.name,
                    avatarUrl: finalUserData.avatarUrl || finalUserData.photoURL || prevUser.avatarUrl || prevUser.photoURL,
                    photoURL: finalUserData.avatarUrl || finalUserData.photoURL || prevUser.avatarUrl || prevUser.photoURL,
                  };
                });
              }
              
              // User role determined
            } catch (firestoreError: any) {
              // Firestore user document check failed (non-critical)
              
              // HARD ADMIN OVERRIDE - Even if Firestore fails, set admin role
              if (mountedRef.current) {
                if (isHardAdmin) {
                  setUserRole("admin");
                  setUser((prevUser) => {
                    if (!prevUser) return prevUser;
                    return {
                      ...prevUser,
                      role: "admin",
                      name: ADMIN_NAME,
                    };
                  });
                  // Hard admin override applied
                } else {
                  setUserRole("user"); // Default to user on error
                }
              }
              // Non-critical - user can still use the app
            }
          })();
        } else {
          // If db not available, apply hard admin override
          if (mountedRef.current) {
            if (isHardAdmin) {
              setUserRole("admin");
              setUser((prevUser) => {
                if (!prevUser) return prevUser;
                return {
                  ...prevUser,
                  role: "admin",
                  name: ADMIN_NAME,
                };
              });
            } else {
              setUserRole("user");
            }
          }
        }
      } else {
        setUser(null);
        setUserRole(null);
        queryClient.setQueryData(["firebase-user"], null);
        setIsLoading(false);
      }
    });

    unsubscribeRef.current = unsubscribe;

    return () => {
      mountedRef.current = false;
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
      initRef.current = false;
    };
  }, []); // Empty deps - runs only once on mount

  const logout = async () => {
    if (!auth) return;
    
    try {
      await signOut(auth);
      // State will be updated by onAuthStateChanged
      
      // Clear all client-side storage
      try {
        localStorage.clear();
        sessionStorage.clear();
        // Clear specific items
        localStorage.removeItem("cubcare_cart");
        localStorage.removeItem("firebase:authUser");
        // Clear any Firebase auth cache
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith("firebase:")) {
            localStorage.removeItem(key);
          }
        });
      } catch (e) {
        // Ignore localStorage errors
        // Error clearing storage (non-critical)
      }
      
      // Clear query cache
      queryClient.clear();
      
      // Redirect to home after logout
      window.location.href = "/";
    } catch (error) {
      // Logout error - handled by auth state change
    }
  };

  // Memoize user object to prevent unnecessary re-renders
  const memoizedUser = useMemo(() => user, [user?.uid, user?.email]);

  return {
    user: memoizedUser,
    isLoading,
    isAuthenticated: !!memoizedUser,
    role: userRole,
    isAdmin: userRole === "admin",
    logout,
    isLoggingOut: false,
  };
}
