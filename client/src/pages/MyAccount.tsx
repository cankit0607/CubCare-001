import { useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertUserSchema } from "@shared/schema";
import { z } from "zod";
import { motion } from "framer-motion";

import { useUserProfile, useUpdateProfile, useOrders } from "@/hooks/use-cubcare";
import { useAuth } from "@/hooks/use-auth";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ChatWidget } from "@/components/support/ChatWidget";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, LogOut, User } from "lucide-react";

// Schema for profile form - partial updates allowed
const profileFormSchema = insertUserSchema.pick({
  name: true,
  gender: true,
  address: true,
  mobile: true
}).partial();

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export default function MyAccount() {
  const [, setLocation] = useLocation();
  const { user: authUser, isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const { data: profile, isLoading: profileLoading } = useUserProfile();
  const { data: orders, isLoading: ordersLoading } = useOrders();
  const { mutate: updateProfile, isPending: isUpdating } = useUpdateProfile();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: "",
      address: "",
      mobile: "",
      gender: undefined,
    }
  });

  // Redirect if not logged in
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      setLocation("/");
    }
  }, [authLoading, isAuthenticated, setLocation]);

  // Pre-fill form when profile loads
  useEffect(() => {
    if (profile) {
      form.reset({
        name: profile.name || "",
        address: profile.address || "",
        mobile: profile.mobile || "",
        gender: profile.gender || undefined,
      });
    }
  }, [profile, form]);

  const onSubmit = (data: ProfileFormValues) => {
    updateProfile(data);
  };

  const handleLogout = () => {
    logout();
    // Redirect happens automatically in use-auth via window.location
  };

  if (authLoading || (isAuthenticated && profileLoading)) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-4xl mx-auto py-16 px-4 space-y-8">
          <Skeleton className="h-40 w-full rounded-3xl" />
          <Skeleton className="h-96 w-full rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null; // Will redirect via useEffect

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <main className="flex-grow py-12 md:py-16 bg-secondary/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="flex flex-col md:flex-row gap-8 items-start">
            
            {/* Sidebar / Profile Card */}
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="w-full md:w-80 space-y-6"
            >
              <Card className="rounded-3xl border-border/60 shadow-lg overflow-hidden">
                <div className="h-24 bg-primary" />
                <div className="px-6 -mt-12 mb-6">
                  <Avatar className="h-24 w-24 border-4 border-white shadow-md">
                    <AvatarImage src={authUser?.profileImageUrl || undefined} />
                    <AvatarFallback className="text-xl bg-secondary text-primary font-bold">
                      {profile?.name?.charAt(0) || authUser?.email?.charAt(0) || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="mt-4">
                    <h2 className="font-display text-2xl font-bold">{profile?.name || "Welcome!"}</h2>
                    <p className="text-muted-foreground text-sm">{authUser?.email}</p>
                  </div>
                </div>
                <div className="p-2 border-t border-border">
                  <Button 
                    variant="ghost" 
                    className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={handleLogout}
                  >
                    <LogOut className="mr-2 h-4 w-4" /> Sign Out
                  </Button>
                </div>
              </Card>
            </motion.div>

            {/* Main Content Tabs */}
            <div className="flex-1 w-full">
              <Tabs defaultValue="orders" className="w-full">
                <TabsList className="bg-white/50 backdrop-blur border border-border/50 p-1 rounded-full w-full justify-start mb-8 h-auto">
                  <TabsTrigger 
                    value="orders" 
                    className="rounded-full px-6 py-2.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all"
                  >
                    <Package className="mr-2 h-4 w-4" /> Order History
                  </TabsTrigger>
                  <TabsTrigger 
                    value="profile" 
                    className="rounded-full px-6 py-2.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all"
                  >
                    <User className="mr-2 h-4 w-4" /> Edit Profile
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="orders" className="space-y-6 focus-visible:outline-none">
                  <h3 className="font-display text-2xl font-bold mb-4">Your Orders</h3>
                  
                  {ordersLoading ? (
                    <div className="space-y-4">
                      {[1, 2].map(i => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
                    </div>
                  ) : orders && orders.length > 0 ? (
                    orders.map((order) => (
                      <Card key={order.id} className="rounded-2xl border-border/50 shadow-sm hover:shadow-md transition-shadow">
                        <CardHeader className="bg-secondary/20 pb-4">
                          <div className="flex justify-between items-center">
                            <div>
                              <CardTitle className="text-lg font-bold">Order #{order.id}</CardTitle>
                              <CardDescription>Placed on {new Date(order.createdAt!).toLocaleDateString()}</CardDescription>
                            </div>
                            <div className="text-right">
                              <div className="font-bold text-lg">${(order.total / 100).toFixed(2)}</div>
                              <div className={`text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-full inline-block mt-1 ${
                                order.status === 'delivered' ? 'bg-green-100 text-green-700' :
                                order.status === 'shipped' ? 'bg-blue-100 text-blue-700' :
                                'bg-yellow-100 text-yellow-700'
                              }`}>
                                {order.status}
                              </div>
                            </div>
                          </div>
                        </CardHeader>
                      </Card>
                    ))
                  ) : (
                    <Card className="rounded-2xl border-dashed border-2 border-border p-12 text-center bg-transparent shadow-none">
                      <div className="mx-auto w-12 h-12 bg-secondary rounded-full flex items-center justify-center mb-4">
                        <Package className="h-6 w-6 text-primary/60" />
                      </div>
                      <h3 className="font-bold text-lg text-primary">No orders yet</h3>
                      <p className="text-muted-foreground mb-6">Looks like you haven't bought anything yet.</p>
                      <Button onClick={() => setLocation('/')} className="rounded-full">Start Shopping</Button>
                    </Card>
                  )}
                </TabsContent>

                <TabsContent value="profile" className="focus-visible:outline-none">
                  <Card className="rounded-3xl border-border/60 shadow-lg">
                    <CardHeader>
                      <CardTitle className="font-display text-2xl">Edit Profile</CardTitle>
                      <CardDescription>Update your personal information below.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                          <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Full Name</FormLabel>
                                <FormControl>
                                  <Input placeholder="John Doe" {...field} className="rounded-xl" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <FormField
                              control={form.control}
                              name="gender"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Gender</FormLabel>
                                  <Select onValueChange={field.onChange} value={field.value || undefined}>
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
                                    <Input placeholder="+1 234 567 890" {...field} className="rounded-xl" />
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
                                <FormLabel>Shipping Address</FormLabel>
                                <FormControl>
                                  <Textarea 
                                    placeholder="123 Main St, City, Country" 
                                    {...field} 
                                    className="rounded-xl min-h-[100px]"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <div className="pt-4">
                            <Button 
                              type="submit" 
                              className="w-full md:w-auto rounded-full px-8" 
                              disabled={isUpdating}
                            >
                              {isUpdating ? "Saving..." : "Save Changes"}
                            </Button>
                          </div>
                        </form>
                      </Form>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </main>

      <Footer />
      <ChatWidget />
    </div>
  );
}
