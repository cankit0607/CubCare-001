import { Link, useLocation } from "wouter";
import { ShoppingBag, Menu, X, Search, User as UserIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/contexts/CartContext";
import { LoginDialog } from "@/components/auth/LoginDialog";
import { UserDropdown } from "./UserDropdown";

export function Navbar() {
  const [location] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { isAuthenticated, isAdmin } = useAuth();
  const { getItemCount } = useCart();
  const cartItemCount = getItemCount();

  const navLinks = [
    { name: "Home", href: "/" },
    { name: "All Products", href: "/products" },
    { name: "Clothing", href: "/category/clothing" },
    { name: "Accessories", href: "/category/accessories" },
    { name: "Toys", href: "/category/toys" },
  ];

  return (
    <nav className="sticky top-0 z-50 w-full bg-background/80 backdrop-blur-md border-b border-border/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          
          {/* Logo */}
          <div className="flex-shrink-0 flex items-center">
            <Link href="/" className="font-display text-3xl font-bold text-primary tracking-tight hover:opacity-90 transition-opacity">
              CubCare
            </Link>
          </div>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center space-x-8 flex-1 justify-center">
            {navLinks.map((link) => (
              <Link 
                key={link.name} 
                href={link.href}
                onClick={(e) => {
                  e.stopPropagation();
                  // Prevent double navigation
                  if (location === link.href) {
                    e.preventDefault();
                  }
                }}
                className={cn(
                  "text-sm font-medium transition-colors hover:text-primary pb-1",
                  location === link.href || (link.href === "/products" && location?.startsWith("/category")) 
                    ? "text-primary border-b-2 border-primary" 
                    : "text-muted-foreground"
                )}
              >
                {link.name}
              </Link>
            ))}
            
            {/* Search Bar */}
            <div className="relative ml-8 flex items-center">
              <Search className="absolute left-3 h-4 w-4 text-muted-foreground pointer-events-none z-10" />
              <Input
                type="search"
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchQuery.trim()) {
                    // Navigate to category page with search - for now just clear
                    setSearchQuery("");
                  }
                }}
                className="pl-10 pr-4 w-64 rounded-full bg-background border-border"
              />
            </div>
          </div>

          {/* Action Icons */}
          <div className="hidden md:flex items-center space-x-4">
            {isAuthenticated ? (
              <>
                {isAdmin && (
                  <Link href="/admin/dashboard">
                    <Button variant="outline" className="rounded-full px-4">
                      Admin Panel
                    </Button>
                  </Link>
                )}
                <UserDropdown />
              </>
            ) : (
              <Button 
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  try {
                    setIsLoginDialogOpen(true);
                  } catch (error) {
                    console.error("Error opening login dialog:", error);
                  }
                }} 
                variant="outline" 
                className="rounded-full px-6"
              >
                Login
              </Button>
            )}
            
            <Link href="/cart">
              <Button variant="ghost" size="icon" className="rounded-full hover:bg-secondary relative">
                <ShoppingBag className="h-5 w-5 text-primary" />
                {cartItemCount > 0 && (
                  <span className="absolute top-1 right-1 h-5 w-5 bg-destructive text-destructive-foreground text-xs font-bold rounded-full flex items-center justify-center">
                    {cartItemCount > 99 ? "99+" : cartItemCount}
                  </span>
                )}
              </Button>
            </Link>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="text-primary hover:text-primary/80 transition-colors p-2"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="md:hidden bg-background border-t border-border">
          <div className="px-4 pt-2 pb-6 space-y-1">
            {navLinks.map((link) => (
              <Link 
                key={link.name} 
                href={link.href}
                className={cn(
                  "block px-3 py-3 rounded-md text-base font-medium",
                  location === link.href 
                    ? "bg-secondary text-primary" 
                    : "text-muted-foreground hover:bg-secondary/50 hover:text-primary"
                )}
                onClick={() => setIsOpen(false)}
              >
                {link.name}
              </Link>
            ))}
            
            <div className="pt-4 border-t border-border mt-4">
               {isAuthenticated ? (
                  <>
                    {isAdmin && (
                      <Link href="/admin/dashboard" onClick={() => setIsOpen(false)} className="block mb-2">
                        <Button className="w-full justify-start" variant="ghost">
                          <UserIcon className="mr-2 h-4 w-4" /> Admin Panel
                        </Button>
                      </Link>
                    )}
                    <div onClick={() => setIsOpen(false)}>
                      <UserDropdown />
                    </div>
                  </>
               ) : (
                 <Button 
                   onClick={(e) => { 
                     e.preventDefault();
                     e.stopPropagation();
                     try {
                       setIsLoginDialogOpen(true); 
                       setIsOpen(false); 
                     } catch (error) {
                       console.error("Error opening login dialog:", error);
                     }
                   }} 
                   className="w-full"
                 >
                   Login
                 </Button>
               )}
            </div>
          </div>
        </div>
      )}
      
      <LoginDialog open={isLoginDialogOpen} onOpenChange={setIsLoginDialogOpen} />
    </nav>
  );
}
