import { useEffect } from "react";
import { useLocation, Link } from "wouter";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/contexts/CartContext";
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
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

interface MenuItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  path: string;
}

interface AccountLayoutProps {
  children: React.ReactNode;
}

export default function AccountLayout({ children }: AccountLayoutProps) {
  const [location, setLocation] = useLocation();
  const { isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const { clearCart } = useCart();

  // Handle query param for auto-opening orders tab
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const section = urlParams.get("section");
    if (section === "orders") {
      // Redirect to orders route if we're on /account with ?section=orders
      if (location === "/account") {
        setLocation("/account/orders");
        // Clean up URL by removing query param
        window.history.replaceState({}, "", "/account/orders");
      }
    }
  }, [location, setLocation]);

  const handleLogout = async () => {
    clearCart();
    await logout();
  };

  const menuItems: MenuItem[] = [
    { id: "profile", label: "My Profile", icon: <User className="h-4 w-4" />, path: "/account/profile" },
    { id: "orders", label: "My Orders", icon: <Package className="h-4 w-4" />, path: "/account/orders" },
    { id: "track", label: "Track Order", icon: <Truck className="h-4 w-4" />, path: "/account/track-order" },
    { id: "wishlist", label: "Wishlist", icon: <Heart className="h-4 w-4" />, path: "/account/wishlist" },
    { id: "addresses", label: "Saved Addresses", icon: <MapPin className="h-4 w-4" />, path: "/account/addresses" },
    { id: "payment", label: "Payment Methods", icon: <CreditCard className="h-4 w-4" />, path: "/account/payments" },
    { id: "transactions", label: "Transaction History", icon: <History className="h-4 w-4" />, path: "/account/transactions" },
  ];

  const supportItems: MenuItem[] = [
    { id: "support", label: "Customer Support", icon: <Headphones className="h-4 w-4" />, path: "/account/support" },
    { id: "chat", label: "Chat With Us", icon: <MessageCircle className="h-4 w-4" />, path: "/account/chat" },
  ];

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      window.location.href = "/";
    }
  }, [authLoading, isAuthenticated]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50/50 via-white to-purple-50/30">
        <Navbar />
        <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            <div className="h-64 w-full rounded-2xl bg-gray-200 animate-pulse" />
            <div className="lg:col-span-3 h-96 w-full rounded-2xl bg-gray-200 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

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
                    {menuItems.map((item) => {
                      // Highlight orders if we're on orders route
                      const isActive = location === item.path || (item.id === "orders" && location.includes("/account/orders"));
                      return (
                        <Link key={item.id} href={item.path}>
                          <button
                            className={`
                              w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left
                              transition-all duration-200
                              ${
                                isActive
                                  ? "bg-blue-50 text-blue-600 font-medium shadow-sm"
                                  : "text-gray-700 hover:bg-gray-50"
                              }
                            `}
                          >
                            {item.icon}
                            <span className="text-sm">{item.label}</span>
                          </button>
                        </Link>
                      );
                    })}
                  </nav>

                  {/* Support Section Divider */}
                  <div className="my-4 border-t border-gray-200" />

                  {/* Support Section */}
                  <nav className="space-y-1">
                    {supportItems.map((item) => (
                      <Link key={item.id} href={item.path}>
                        <button
                          className={`
                            w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left
                            transition-all duration-200
                            ${
                              location === item.path
                                ? "bg-blue-50 text-blue-600 font-medium shadow-sm"
                                : "text-gray-700 hover:bg-gray-50"
                            }
                          `}
                        >
                          {item.icon}
                          <span className="text-sm">{item.label}</span>
                        </button>
                      </Link>
                    ))}
                  </nav>
                </CardContent>
              </Card>
            </div>

            {/* RIGHT COLUMN: Content Area */}
            <div className="lg:col-span-3">
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
              >
                {children}
              </motion.div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

