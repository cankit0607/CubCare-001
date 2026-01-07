import { useState } from "react";
import { Link } from "wouter";
import { ShoppingBag, Heart } from "lucide-react";
import { Product } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/hooks/use-wishlist";
import { motion } from "framer-motion";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem, getItemQuantity } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  const quantity = getItemQuantity(product.id);
  const [isPending, setIsPending] = useState(false);
  const inWishlist = isInWishlist(product.id);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (isPending) return;

    try {
      setIsPending(true);
      addItem(product, 1);
    } catch (err) {
      // Error handled in CartContext
    } finally {
      setTimeout(() => {
        setIsPending(false);
      }, 300);
    }
  };

  const handleWishlistToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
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
  };

  return (
    <Link href={`/product/${product.id}`} className="group block h-full">
      <motion.div 
        whileHover={{ y: -5 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="h-full bg-card rounded-2xl overflow-hidden border border-border/50 shadow-sm hover:shadow-xl hover:border-primary/20 transition-all duration-300 flex flex-col"
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-secondary/30">
          <img 
            src={product.imageUrl} 
            alt={product.name}
            className="object-cover w-full h-full transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-300" />
          
          <div className="absolute bottom-4 right-4 flex gap-2 translate-y-12 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 z-10">
            <button
              onClick={handleWishlistToggle}
              className={`p-3 rounded-full shadow-lg transition-all duration-300 ${
                inWishlist 
                  ? "bg-red-500 text-white hover:bg-red-600" 
                  : "bg-white text-primary hover:bg-primary hover:text-white"
              }`}
              title={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <Heart className={`w-5 h-5 ${inWishlist ? "fill-current" : ""}`} />
            </button>
            <button
              onClick={handleAddToCart}
              disabled={isPending}
              className="bg-white text-primary p-3 rounded-full shadow-lg transition-all duration-300 hover:bg-primary hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
              title="Add to cart"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <ShoppingBag className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-5 flex flex-col flex-grow">
          <div className="text-xs font-semibold text-primary/60 uppercase tracking-wider mb-1">
            {product.category}
          </div>
          <h3 className="font-display text-lg font-bold text-primary mb-2 leading-tight group-hover:text-primary/80 transition-colors">
            {product.name}
          </h3>
          <div className="mt-auto flex items-center justify-between">
            <span className="text-lg font-medium text-primary">
              ${(product.price / 100).toFixed(2)}
            </span>
          </div>
        </div>
      </motion.div>
    </Link>
  );
}
