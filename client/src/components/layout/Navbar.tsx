import { Link, useLocation } from "wouter";
import { ShoppingBag, Menu, X, User as UserIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useUserProfile } from "@/hooks/use-cubcare";
import { useAuth } from "@/hooks/use-auth";

export function Navbar() {
  const [location] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const { data: profile } = useUserProfile();
  const { isAuthenticated, user, logout } = useAuth();

  const navLinks = [
    { name: "Home", href: "/" },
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
          <div className="hidden md:flex items-center space-x-8">
            {navLinks.map((link) => (
              <Link 
                key={link.name} 
                href={link.href}
                className={cn(
                  "text-sm font-medium transition-colors hover:text-primary",
                  location === link.href ? "text-primary border-b-2 border-primary" : "text-muted-foreground"
                )}
              >
                {link.name}
              </Link>
            ))}
          </div>

          {/* Action Icons */}
          <div className="hidden md:flex items-center space-x-4">
            {isAuthenticated ? (
               <Link href="/account">
                 <Button variant="ghost" size="icon" className="rounded-full hover:bg-secondary">
                   <UserIcon className="h-5 w-5 text-primary" />
                 </Button>
               </Link>
            ) : (
              <Button onClick={() => window.location.href = '/api/login'} variant="outline" className="rounded-full px-6">
                Login
              </Button>
            )}
            
            <Button variant="ghost" size="icon" className="rounded-full hover:bg-secondary relative">
              <ShoppingBag className="h-5 w-5 text-primary" />
              <span className="absolute top-1 right-1 h-2 w-2 bg-destructive rounded-full" />
            </Button>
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
                  <Link href="/account" onClick={() => setIsOpen(false)}>
                    <Button className="w-full justify-start" variant="ghost">
                      <UserIcon className="mr-2 h-4 w-4" /> My Account
                    </Button>
                  </Link>
               ) : (
                 <Button onClick={() => window.location.href = '/api/login'} className="w-full">
                   Login
                 </Button>
               )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
