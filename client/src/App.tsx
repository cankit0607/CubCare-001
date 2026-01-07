import { Switch, Route, useLocation } from "wouter";
import { useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CartProvider } from "@/contexts/CartContext";

import Home from "@/pages/Home";
import CategoryPage from "@/pages/CategoryPage";
import ProductDetail from "@/pages/ProductDetail";
import MyAccount from "@/pages/MyAccount";
import Cart from "@/pages/Cart";
import NotFound from "@/pages/not-found";
import { AdminGuard } from "@/hooks/use-admin";
import { AdminLayout } from "@/components/admin/AdminLayout";
import AdminIndex from "@/pages/admin/AdminIndex";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminProducts from "@/pages/admin/AdminProducts";
import AdminOrders from "@/pages/admin/AdminOrders";
import AdminUsers from "@/pages/admin/AdminUsers";
import AdminSettings from "@/pages/admin/AdminSettings";
import AdminAnalytics from "@/pages/admin/AdminAnalytics";
import AdminChat from "@/pages/admin/AdminChat";
import AccountLayout from "@/pages/account/AccountLayout";
import MyProfile from "@/pages/account/MyProfile";
import MyOrders from "@/pages/account/MyOrders";
import TrackOrder from "@/pages/account/TrackOrder";
import Wishlist from "@/pages/account/Wishlist";
import SavedAddresses from "@/pages/account/SavedAddresses";
import PaymentMethods from "@/pages/account/PaymentMethods";
import TransactionHistory from "@/pages/account/TransactionHistory";
import CustomerSupport from "@/pages/account/CustomerSupport";
import ChatWithUs from "@/pages/account/ChatWithUs";
import WishlistPage from "@/pages/Wishlist";
import TrackOrderPage from "@/pages/TrackOrder";

function AccountRedirect() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    setLocation("/account/profile");
  }, [setLocation]);
  return null;
}

function AdminRouter() {
  return (
    <AdminGuard>
      <AdminLayout>
        <Switch>
          <Route path="/admin" component={AdminIndex} />
          <Route path="/admin/dashboard" component={AdminDashboard} />
          <Route path="/admin/analytics" component={AdminAnalytics} />
          <Route path="/admin/chat" component={AdminChat} />
          <Route path="/admin/products" component={AdminProducts} />
          <Route path="/admin/orders" component={AdminOrders} />
          <Route path="/admin/users" component={AdminUsers} />
          <Route path="/admin/settings" component={AdminSettings} />
          <Route component={NotFound} />
        </Switch>
      </AdminLayout>
    </AdminGuard>
  );
}

function AccountRouter() {
  return (
    <AccountLayout>
      <Switch>
        <Route path="/account/profile" component={MyProfile} />
        <Route path="/account/orders" component={MyOrders} />
        <Route path="/account/track-order" component={TrackOrder} />
        <Route path="/account/wishlist" component={Wishlist} />
        <Route path="/account/addresses" component={SavedAddresses} />
        <Route path="/account/payments" component={PaymentMethods} />
        <Route path="/account/transactions" component={TransactionHistory} />
        <Route path="/account/support" component={CustomerSupport} />
        <Route path="/account/chat" component={ChatWithUs} />
        <Route component={NotFound} />
      </Switch>
    </AccountLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/category/:category" component={CategoryPage} />
      <Route path="/products" component={CategoryPage} />
      <Route path="/product/:id" component={ProductDetail} />
      <Route path="/cart" component={Cart} />
      
      {/* Standalone Pages */}
      <Route path="/wishlist" component={WishlistPage} />
      <Route path="/track-order" component={TrackOrderPage} />
      
      {/* Account Routes */}
      <Route path="/account/:rest*" component={AccountRouter} />
      
      {/* Legacy account route redirect to profile */}
      <Route path="/account" component={AccountRedirect} />
      
      {/* Admin Routes */}
      <Route path="/admin/:rest*" component={AdminRouter} />
      
      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </CartProvider>
    </QueryClientProvider>
  );
}

export default App;
