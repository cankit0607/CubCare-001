import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { auth, db } from "@/lib/firebase";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const signupSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type SignupFormValues = z.infer<typeof signupSchema>;

interface LoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function LoginDialog({ open, onOpenChange }: LoginDialogProps) {
  const [activeTab, setActiveTab] = useState<"login" | "signup">("login");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const signupForm = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { email: "", password: "", firstName: "", lastName: "" },
  });

  const loginMutation = useMutation({
    mutationFn: async (data: LoginFormValues) => {
      if (!auth) {
        throw new Error("Firebase Authentication is not initialized");
      }
      
      try {
        // Sign in with Firebase Auth
        // Add timeout wrapper for login (3 seconds max)
        const loginPromise = signInWithEmailAndPassword(auth, data.email, data.password);
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error("Login timeout. Please check your connection and try again.")), 3000);
        });

        const userCredential = await Promise.race([
          loginPromise,
          timeoutPromise,
        ]) as any;
        
        const user = userCredential.user;
        
        // Return basic user data immediately - don't fetch Firestore during login
        // Firestore profile will be fetched in background via useAuth hook
        return {
          uid: user.uid,
          email: user.email,
        };
      } catch (error: any) {
        // Map Firebase error codes to user-friendly messages
        let errorMessage = "Login failed. Please try again.";
        
        if (error.code) {
          switch (error.code) {
            case "auth/user-not-found":
              errorMessage = "No account found with this email address.";
              break;
            case "auth/wrong-password":
              errorMessage = "Incorrect password. Please try again.";
              break;
            case "auth/invalid-email":
              errorMessage = "Invalid email address format.";
              break;
            case "auth/user-disabled":
              errorMessage = "This account has been disabled. Please contact support.";
              break;
            case "auth/too-many-requests":
              errorMessage = "Too many failed attempts. Please try again later.";
              break;
            case "auth/network-request-failed":
              errorMessage = "Network error. Please check your connection.";
              break;
            case "auth/invalid-credential":
              errorMessage = "Invalid email or password.";
              break;
            case "auth/configuration-not-found":
              errorMessage = "Firebase Authentication is not configured properly.";
              break;
            case "auth/operation-not-allowed":
              errorMessage = "Email/Password authentication is not enabled.";
              break;
            default:
              errorMessage = error.message || "Login failed. Please try again.";
          }
        } else if (error.message) {
          errorMessage = error.message;
        }
        
        throw new Error(errorMessage);
      }
    },
    onSuccess: async (userData) => {
      // Invalidate queries to trigger profile fetch in background
      queryClient.invalidateQueries({ queryKey: ["firebase-user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      
      // Check if user is admin and redirect
      if (db && userData?.uid) {
        try {
              // Check hard admin override first
              const isHardAdmin = userData.email?.toLowerCase() === "choudharyankit9952@gmail.com";
              
              // Check Firestore role
              try {
                const userDoc = await getDoc(doc(db, "users", userData.uid));
                let role: "user" | "admin" = "user";
                
                if (isHardAdmin) {
                  // Hard admin override - always admin
                  role = "admin";
                } else if (userDoc.exists()) {
                  role = userDoc.data().role === "admin" ? "admin" : "user";
                }
                
                // Redirect based on role
                if (role === "admin") {
                  setTimeout(() => {
                    setLocation("/admin/dashboard");
                  }, 500);
                  toast({
                    title: "Welcome back, Admin!",
                    description: "Redirecting to admin dashboard...",
                    duration: 2000,
                  });
                  onOpenChange(false);
                  loginForm.reset();
                  return;
                } else {
                  // Regular user - redirect to account
                  setTimeout(() => {
                    setLocation("/account");
                  }, 500);
                }
              } catch (error) {
                // If Firestore check fails, use hard admin override
                if (isHardAdmin) {
                  setTimeout(() => {
                    setLocation("/admin/dashboard");
                  }, 500);
                  toast({
                    title: "Welcome back, Admin!",
                    description: "Redirecting to admin dashboard...",
                    duration: 2000,
                  });
                  onOpenChange(false);
                  loginForm.reset();
                  return;
                }
              }
        } catch (error) {
          // Non-critical - continue with normal login
          // Error checking admin role - non-critical
        }
      }
      
      toast({
        title: "Welcome back!",
        description: "You have successfully logged in.",
        duration: 2000,
      });
      
      // Close dialog and reset form immediately
      onOpenChange(false);
      loginForm.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: error.message || "Unable to login. Please try again.",
        variant: "destructive",
      });
    },
  });

  const signupMutation = useMutation({
    mutationFn: async (data: SignupFormValues) => {
      if (!auth) {
        throw new Error("Firebase Authentication is not initialized");
      }
      
      try {
        // Create user with Firebase Auth - this is the only required step
        const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
        const user = userCredential.user;
        
        // User created in Firebase Auth
        
        // Save user data to Firestore (non-blocking) - auto-create on signup
        if (db) {
          try {
            const { isAdminEmail } = await import("@/lib/admin-emails");
            
            // Hard admin override check
            const isHardAdmin = user.email?.toLowerCase() === "choudharyankit9952@gmail.com";
            const role = isHardAdmin ? "admin" : (isAdminEmail(user.email) ? "admin" : "user");
            
            // Force admin user creation for hard admin email
            const userData = isHardAdmin ? {
              uid: user.uid,
              email: user.email,
              name: "Ankit Choudhary",
              role: "admin", // Force admin
              avatarUrl: null,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            } : {
              uid: user.uid,
              email: user.email,
              name: data.firstName && data.lastName 
                ? `${data.firstName} ${data.lastName}`.trim()
                : data.firstName || data.lastName || null,
              firstName: data.firstName || null,
              lastName: data.lastName || null,
              role,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            
            // Use setDoc with merge: true to create or update
            await setDoc(doc(db, "users", user.uid), userData, { merge: true });
            // User data saved to Firestore
          } catch (firestoreError: any) {
              // Firestore save error - non-critical
            // Don't throw - user is created in Auth, Firestore save failure is non-critical
            if (firestoreError.code === "permission-denied") {
                // Firestore permission denied - check security rules
            }
          }
        }
        
        // Sync user to backend database (non-blocking)
        try {
          await fetch("/api/user", {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              "x-firebase-uid": user.uid,
              "x-firebase-email": user.email || "",
              "x-firebase-firstname": data.firstName || "",
              "x-firebase-lastname": data.lastName || "",
            },
            credentials: "include",
            body: JSON.stringify({
              email: user.email,
              firstName: data.firstName || null,
              lastName: data.lastName || null,
            }),
          }).catch(() => {
            // Ignore backend sync errors - user is already created in Firebase
          });
        } catch (backendError) {
          // Ignore - user is already created in Firebase Auth
        }
        
        // Return user data immediately - signup is successful
        return {
          uid: user.uid,
          email: user.email,
          firstName: data.firstName || null,
          lastName: data.lastName || null,
        };
      } catch (error: any) {
        // Map Firebase error codes to user-friendly messages
        let errorMessage = "Registration failed. Please try again.";
        
        if (error.code) {
          switch (error.code) {
            case "auth/email-already-in-use":
              errorMessage = "An account with this email already exists. Please sign in instead.";
              break;
            case "auth/invalid-email":
              errorMessage = "Invalid email address format.";
              break;
            case "auth/weak-password":
              errorMessage = "Password must be at least 6 characters long.";
              break;
            case "auth/network-request-failed":
              errorMessage = "Network error. Please check your connection.";
              break;
            case "auth/configuration-not-found":
              errorMessage = "Firebase Authentication is not configured properly.";
              break;
            case "auth/operation-not-allowed":
              errorMessage = "Email/Password authentication is not enabled.";
              break;
            default:
              errorMessage = error.message || "Registration failed. Please try again.";
          }
        } else if (error.message) {
          errorMessage = error.message;
        }
        
        throw new Error(errorMessage);
      }
    },
    onSuccess: async (userData) => {
      queryClient.invalidateQueries({ queryKey: ["firebase-user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      
      // Check if user is admin and redirect
      const isHardAdmin = userData?.email?.toLowerCase() === "choudharyankit9952@gmail.com";
      
      if (isHardAdmin) {
        // Hard admin - redirect to admin dashboard
        setTimeout(() => {
          setLocation("/admin/dashboard");
        }, 500);
        toast({
          title: "Account created!",
          description: "Welcome, Admin! Redirecting to admin dashboard...",
          duration: 2000,
        });
        onOpenChange(false);
        signupForm.reset();
        return;
      }
      
      // Check Firestore role for other users
      if (db && userData?.uid) {
        try {
          const userDoc = await getDoc(doc(db, "users", userData.uid));
          if (userDoc.exists() && userDoc.data().role === "admin") {
            setTimeout(() => {
              setLocation("/admin/dashboard");
            }, 500);
            toast({
              title: "Account created!",
              description: "Welcome, Admin! Redirecting to admin dashboard...",
              duration: 2000,
            });
            onOpenChange(false);
            signupForm.reset();
            return;
          }
        } catch (error) {
          // Continue with regular redirect
        }
      }
      
      // Regular user - redirect to account
      setTimeout(() => {
        setLocation("/account");
      }, 500);
      
      toast({
        title: "Account created!",
        description: "You have successfully registered and logged in.",
        duration: 3000,
      });
      onOpenChange(false);
      signupForm.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message || "Unable to register. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onLoginSubmit = (data: LoginFormValues) => {
    loginMutation.mutate(data);
  };

  const onSignupSubmit = (data: SignupFormValues) => {
    signupMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Welcome to CubCare</DialogTitle>
          <DialogDescription>
            Sign in to your account or create a new one to continue shopping.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "login" | "signup")} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Login</TabsTrigger>
            <TabsTrigger value="signup">Sign Up</TabsTrigger>
          </TabsList>

          <TabsContent value="login" className="space-y-4 mt-4">
            <Form {...loginForm}>
              <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                <FormField
                  control={loginForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="you@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={loginForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="••••••••" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
                  {loginMutation.isPending ? "Logging in..." : "Login"}
                </Button>
              </form>
            </Form>
          </TabsContent>

          <TabsContent value="signup" className="space-y-4 mt-4">
            <Form {...signupForm}>
              <form onSubmit={signupForm.handleSubmit(onSignupSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={signupForm.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={signupForm.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={signupForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="you@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={signupForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="••••••••" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={signupMutation.isPending}>
                  {signupMutation.isPending ? "Creating account..." : "Sign Up"}
                </Button>
              </form>
            </Form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
