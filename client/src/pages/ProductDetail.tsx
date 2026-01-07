import { useRoute, Link } from "wouter";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useProduct } from "@/hooks/use-cubcare";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/hooks/use-wishlist";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ShoppingBag, Truck, ShieldCheck, RefreshCw, Minus, Plus, Heart } from "lucide-react";
import { ChatWidget } from "@/components/support/ChatWidget";
import { useState } from "react";

export default function ProductDetail() {
  const [, params] = useRoute("/product/:id");
  const id = parseInt(params?.id || "0");
  
  const { data: product, isLoading } = useProduct(id);
  const { addItem, updateQuantity, getItemQuantity } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  const [quantity, setQuantity] = useState(1);
  const cartQuantity = product ? getItemQuantity(product.id) : 0;
  const inWishlist = product ? isInWishlist(product.id) : false;

  const handleAddToCart = () => {
    if (product) {
      addItem(product, quantity);
      setQuantity(1); // Reset quantity after adding
    }
  };

  const handleWishlistToggle = () => {
    if (product) {
      if (inWishlist) {
        removeFromWishlist(product.id);
      } else {
        addToWishlist({
          id: product.id,
          name: product.name,
          price: product.price,
          imageUrl: product.imageUrl,
          category: product.category,
        });
      }
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <Skeleton className="aspect-[4/5] w-full rounded-3xl" />
            <div className="space-y-6">
              <Skeleton className="h-10 w-3/4" />
              <Skeleton className="h-6 w-1/4" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-14 w-40" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex-grow flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">Product not found</h2>
            <Link href="/">
              <Button>Back to Home</Button>
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      
      <main className="flex-grow py-12 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <Link href={`/category/${product.category}`}>
            <Button variant="ghost" className="mb-8 pl-0 hover:pl-2 transition-all">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to {product.category}
            </Button>
          </Link>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20">
            {/* Image Column */}
            <div className="relative rounded-3xl overflow-hidden bg-secondary/30 border border-border shadow-sm">
              <img 
                src={product.imageUrl} 
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Content Column */}
            <div className="space-y-8">
              <div>
                <p className="text-sm font-semibold text-primary/60 uppercase tracking-widest mb-2">
                  {product.category}
                </p>
                <h1 className="font-display text-4xl md:text-5xl font-bold text-primary leading-tight mb-4">
                  {product.name}
                </h1>
                <p className="text-3xl font-medium text-primary">
                  ₹{(product.price / 100).toFixed(2)}
                </p>
              </div>

              <div className="prose text-muted-foreground leading-relaxed">
                <p>{product.description}</p>
              </div>

              <div className="pt-6 border-t border-border space-y-4">
                {/* Quantity Selector */}
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-muted-foreground">Quantity:</span>
                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 rounded-full"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      disabled={quantity <= 1}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="text-lg font-semibold w-12 text-center">{quantity}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 rounded-full"
                      onClick={() => setQuantity(quantity + 1)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Add to Cart Button */}
                <div className="flex gap-4">
                  <Button 
                    size="lg" 
                    className="flex-1 h-14 text-lg rounded-full"
                    onClick={handleAddToCart}
                  >
                    <ShoppingBag className="mr-2 h-5 w-5" />
                    {cartQuantity > 0 ? `Add More (${cartQuantity} in cart)` : "Add to Cart"}
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-14 text-lg rounded-full"
                    onClick={handleWishlistToggle}
                  >
                    <Heart className={`mr-2 h-5 w-5 ${inWishlist ? "fill-current text-red-500" : ""}`} />
                    {inWishlist ? "In Wishlist" : "Wishlist"}
                  </Button>
                  {cartQuantity > 0 && (
                    <Link href="/cart">
                      <Button 
                        size="lg" 
                        variant="outline"
                        className="h-14 text-lg rounded-full"
                      >
                        View Cart
                      </Button>
                    </Link>
                  )}
                </div>
              </div>

              {/* Value Props */}
              <div className="grid grid-cols-1 gap-4 pt-8">
                <div className="flex items-center space-x-3 text-sm text-primary/80">
                  <div className="bg-secondary p-2 rounded-full">
                    <Truck className="h-4 w-4" />
                  </div>
                  <span>Free shipping on orders over $50</span>
                </div>
                <div className="flex items-center space-x-3 text-sm text-primary/80">
                  <div className="bg-secondary p-2 rounded-full">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <span>Secure checkout & payment</span>
                </div>
                <div className="flex items-center space-x-3 text-sm text-primary/80">
                  <div className="bg-secondary p-2 rounded-full">
                    <RefreshCw className="h-4 w-4" />
                  </div>
                  <span>30-day easy returns</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
      <ChatWidget />
    </div>
  );
}
