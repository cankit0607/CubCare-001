import { useEffect, useState, useMemo, useCallback } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertUserSchema } from "@shared/schema";
import { z } from "zod";
import { motion } from "framer-motion";

import { useUserProfile, useUpdateProfile, useOrders } from "@/hooks/use-cubcare";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/contexts/CartContext";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ChatWidget } from "@/components/support/ChatWidget";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileCard } from "@/components/profile/ProfileCard";
import {
  User,
  Package,
  Truck,
  Heart,
  MapPin,
  CreditCard,
  History,
  Headphones,
  MessageCircle,
  Edit,
  X,
  Check,
} from "lucide-react";

// Schema for profile form - partial updates allowed
const profileFormSchema = insertUserSchema.pick({
  name: true,
  gender: true,
  address: true,
  mobile: true,
  email: true,
}).partial();

type ProfileFormValues = z.infer<typeof profileFormSchema>;

type MenuItem = {
  id: string;
  label: string;
  icon: React.ReactNode;
};

export default function MyAccount() {
  const [location, setLocation] = useLocation();
  const { user: authUser, isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const { clearCart } = useCart();
  const { data: profile, isLoading: profileLoading } = useUserProfile();
  const { data: orders, isLoading: ordersLoading } = useOrders();
  const { mutate: updateProfile, isPending: isUpdating } = useUpdateProfile();
  const [activeSection, setActiveSection] = useState<string>("profile");
  const [isEditing, setIsEditing] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: "",
      address: "",
      mobile: "",
      email: "",
      gender: undefined,
    },
  });

  // Memoize default values to prevent form reset loops
  const defaultValues = useMemo(() => {
    if (profile) {
      return {
        name: profile.name || "",
        address: profile.address || "",
        mobile: profile.mobile || "",
        email: profile.email || authUser?.email || "",
        gender: profile.gender || undefined,
      };
    }
    if (authUser) {
      return {
        email: authUser.email || "",
        name: "",
        address: "",
        mobile: "",
        gender: undefined,
      };
    }
    return {
      name: "",
      address: "",
      mobile: "",
      email: "",
      gender: undefined,
    };
  }, [profile?.name, profile?.address, profile?.mobile, profile?.email, profile?.gender, authUser?.email]);

  // Redirect if not logged in - only when authLoading is false
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      setLocation("/");
    }
  }, [authLoading, isAuthenticated, setLocation]);

  // Read URL query params to set active section
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const section = urlParams.get("section");
    if (section && (section === "orders" || section === "wishlist")) {
      setActiveSection(section);
    }
  }, [location]);

  // Pre-fill form when profile loads - only reset when values actually change
  useEffect(() => {
    if (!authLoading) {
      form.reset(defaultValues);
    }
  }, [defaultValues, authLoading, form]);

  const handleLogout = useCallback(async () => {
    clearCart();
    await logout();
  }, [clearCart, logout]);

  const onSubmit = useCallback((data: ProfileFormValues) => {
    // Close edit mode immediately for instant UI feedback
    setIsEditing(false);
    
    // Update profile (UI already updated optimistically)
    updateProfile(data);
  }, [updateProfile]);

  const handleCancelEdit = useCallback(() => {
    setIsEditing(false);
    // Reset form to original values
    form.reset(defaultValues);
  }, [form, defaultValues]);

  const menuItems: MenuItem[] = useMemo(() => [
    { id: "profile", label: "My Profile", icon: <User className="h-4 w-4" /> },
    { id: "orders", label: "My Orders", icon: <Package className="h-4 w-4" /> },
    { id: "track", label: "Track Order", icon: <Truck className="h-4 w-4" /> },
    { id: "wishlist", label: "Wishlist", icon: <Heart className="h-4 w-4" /> },
    { id: "addresses", label: "Saved Addresses", icon: <MapPin className="h-4 w-4" /> },
    { id: "payment", label: "Payment Methods", icon: <CreditCard className="h-4 w-4" /> },
    { id: "transactions", label: "Transaction History", icon: <History className="h-4 w-4" /> },
  ], []);

  const supportItems: MenuItem[] = useMemo(() => [
    { id: "support", label: "Customer Support", icon: <Headphones className="h-4 w-4" /> },
    { id: "chat", label: "Chat With Us", icon: <MessageCircle className="h-4 w-4" /> },
  ], []);

  // Show loading ONLY when auth is loading - not profile loading
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50/50 via-white to-purple-50/30">
        <Navbar />
        <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            <Skeleton className="h-64 w-full rounded-2xl" />
            <Skeleton className="lg:col-span-3 h-96 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  // Redirect if not authenticated - will be handled by useEffect
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/50 via-white to-purple-50/30 flex flex-col">
      <Navbar />

      <main className="flex-grow py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">My Account</h1>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* LEFT COLUMN: Profile Card + Sidebar Menu */}
            <div className="lg:col-span-1 space-y-4">
              {/* PROFILE CARD */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <ProfileCard onLogout={handleLogout} />
              </motion.div>

              {/* ACCOUNT MENU */}
              <Card className="rounded-2xl border-0 shadow-md bg-white">
                <CardContent className="p-4">
                  <nav className="space-y-1">
                    {menuItems.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setActiveSection(item.id)}
                        className={`
                          w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left
                          transition-all duration-200
                          ${
                            activeSection === item.id
                              ? "bg-blue-50 text-blue-600 font-medium shadow-sm"
                              : "text-gray-700 hover:bg-gray-50"
                          }
                        `}
                      >
                        {item.icon}
                        <span className="text-sm">{item.label}</span>
                      </button>
                    ))}
                  </nav>

                  {/* Support Section Divider */}
                  <div className="my-4 border-t border-gray-200" />

                  {/* Support Section */}
                  <nav className="space-y-1">
                    {supportItems.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setActiveSection(item.id)}
                        className={`
                          w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left
                          transition-all duration-200
                          ${
                            activeSection === item.id
                              ? "bg-blue-50 text-blue-600 font-medium shadow-sm"
                              : "text-gray-700 hover:bg-gray-50"
                          }
                        `}
                      >
                        {item.icon}
                        <span className="text-sm">{item.label}</span>
                      </button>
                    ))}
                  </nav>
                </CardContent>
              </Card>
            </div>

            {/* RIGHT COLUMN: Content Area */}
            <div className="lg:col-span-3">
              {activeSection === "profile" && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <Card className="rounded-2xl border-0 shadow-md bg-white">
                    <CardHeader className="pb-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-2xl font-bold text-gray-900">
                            My Profile
                          </CardTitle>
                          <CardDescription className="mt-1">
                            View and edit your personal details.
                          </CardDescription>
                        </div>
                        {!isEditing && (
                          <Button
                            variant="outline"
                            size="icon"
                            className="rounded-xl"
                            onClick={() => setIsEditing(true)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent>
                      {isEditing ? (
                        <Form {...form}>
                          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>First Name</FormLabel>
                                    <FormControl>
                                      <Input
                                        placeholder="Enter first name"
                                        {...field}
                                        value={field.value || ""}
                                        className="rounded-xl"
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={form.control}
                                name="email"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Email</FormLabel>
                                    <FormControl>
                                      <Input
                                        type="email"
                                        placeholder="Enter email"
                                        {...field}
                                        value={field.value || ""}
                                        disabled
                                        className="rounded-xl bg-gray-50"
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <FormField
                                control={form.control}
                                name="gender"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Gender</FormLabel>
                                    <Select
                                      onValueChange={field.onChange}
                                      value={field.value || undefined}
                                    >
                                      <FormControl>
                                        <SelectTrigger className="rounded-xl">
                                          <SelectValue placeholder="Select gender" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        <SelectItem value="male">Male</SelectItem>
                                        <SelectItem value="female">Female</SelectItem>
                                        <SelectItem value="other">Other</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={form.control}
                                name="mobile"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Mobile Number</FormLabel>
                                    <FormControl>
                                      <Input
                                        placeholder="Enter mobile number"
                                        {...field}
                                        value={field.value || ""}
                                        className="rounded-xl"
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>

                            <FormField
                              control={form.control}
                              name="address"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Address</FormLabel>
                                  <FormControl>
                                    <Textarea
                                      placeholder="Enter your address"
                                      {...field}
                                      value={field.value || ""}
                                      className="rounded-xl min-h-[100px]"
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <div className="flex gap-3 pt-4">
                              <Button
                                type="submit"
                                className="rounded-xl px-6"
                                disabled={isUpdating}
                              >
                                <Check className="mr-2 h-4 w-4" />
                                {isUpdating ? "Saving..." : "Save Changes"}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                className="rounded-xl px-6"
                                onClick={handleCancelEdit}
                                disabled={isUpdating}
                              >
                                <X className="mr-2 h-4 w-4" />
                                Cancel
                              </Button>
                            </div>
                          </form>
                        </Form>
                      ) : (
                        <div className="space-y-6">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                              <label className="text-sm font-medium text-gray-500 mb-1 block">
                                First Name
                              </label>
                              <p className="text-gray-900 font-medium">
                                {profile?.name?.split(" ")[0] || "Not set"}
                              </p>
                            </div>

                            <div>
                              <label className="text-sm font-medium text-gray-500 mb-1 block">
                                Last Name
                              </label>
                              <p className="text-gray-900 font-medium">
                                {profile?.name?.split(" ").slice(1).join(" ") || "Not set"}
                              </p>
                            </div>

                            <div>
                              <label className="text-sm font-medium text-gray-500 mb-1 block">
                                Email
                              </label>
                              <p className="text-gray-900 font-medium">
                                {authUser?.email || profile?.email || "Not set"}
                              </p>
                            </div>

                            <div>
                              <label className="text-sm font-medium text-gray-500 mb-1 block">
                                Gender
                              </label>
                              <p className="text-gray-900 font-medium capitalize">
                                {profile?.gender || "Not set"}
                              </p>
                            </div>

                            <div>
                              <label className="text-sm font-medium text-gray-500 mb-1 block">
                                Mobile Number
                              </label>
                              <p className="text-gray-900 font-medium">
                                {profile?.mobile || "Not set"}
                              </p>
                            </div>

                            <div className="md:col-span-2">
                              <label className="text-sm font-medium text-gray-500 mb-1 block">
                                Address
                              </label>
                              <p className="text-gray-900 font-medium">
                                {profile?.address || "Not set"}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {activeSection === "orders" && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <Card className="rounded-2xl border-0 shadow-md bg-white">
                    <CardHeader>
                      <CardTitle className="text-2xl font-bold text-gray-900">
                        My Orders
                      </CardTitle>
                      <CardDescription>View your order history and track shipments.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {ordersLoading ? (
                        <div className="space-y-4">
                          {[1, 2].map((i) => (
                            <Skeleton key={i} className="h-32 w-full rounded-xl" />
                          ))}
                        </div>
                      ) : orders && Array.isArray(orders) && orders.length > 0 ? (
                        <div className="space-y-4">
                          {orders.map((order: any) => {
                            // Handle Firestore timestamp
                            const createdAt = order.createdAt?.toDate 
                              ? order.createdAt.toDate() 
                              : (order.createdAt ? new Date(order.createdAt) : new Date());
                            const totalAmount = Number(order.totalAmount) || 0;
                            const status = order.status || "pending";
                            
                            return (
                              <Card
                                key={order.id || `order-${Math.random()}`}
                                className="rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow"
                              >
                                <CardContent className="p-6">
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <h3 className="font-bold text-lg">Order #{order.id?.slice(0, 8)}</h3>
                                      <p className="text-sm text-gray-500 mt-1">
                                        Placed on {createdAt.toLocaleDateString()}
                                      </p>
                                    </div>
                                    <div className="text-right">
                                      <p className="font-bold text-lg">
                                        ₹{(totalAmount / 100).toFixed(2)}
                                      </p>
                                      <span
                                        className={`text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-full inline-block mt-1 ${
                                          status === "delivered"
                                            ? "bg-green-100 text-green-700"
                                            : status === "shipped"
                                              ? "bg-blue-100 text-blue-700"
                                              : "bg-yellow-100 text-yellow-700"
                                        }`}
                                      >
                                        {status}
                                      </span>
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center py-12">
                          <Package className="h-16 w-16 mx-auto text-gray-300 mb-4" />
                          <h3 className="font-bold text-lg text-gray-900 mb-2">No orders yet</h3>
                          <p className="text-gray-500 mb-6">
                            Looks like you haven't placed any orders yet.
                          </p>
                          <Button onClick={() => setLocation("/products")} className="rounded-xl">
                            Start Shopping
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* Placeholder sections for other menu items */}
              {(activeSection === "track" ||
                activeSection === "wishlist" ||
                activeSection === "addresses" ||
                activeSection === "payment" ||
                activeSection === "transactions" ||
                activeSection === "support" ||
                activeSection === "chat") && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <Card className="rounded-2xl border-0 shadow-md bg-white">
                    <CardHeader>
                      <CardTitle className="text-2xl font-bold text-gray-900">
                        {menuItems
                          .concat(supportItems)
                          .find((item) => item.id === activeSection)?.label || "Coming Soon"}
                      </CardTitle>
                      <CardDescription>
                        This section is coming soon. We're working hard to bring you more features!
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
      <ChatWidget />
    </div>
  );
}
