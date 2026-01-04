import { Link } from "wouter";
import { ShoppingBag } from "lucide-react";
import { Product } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { useCreateOrder } from "@/hooks/use-cubcare";
import { motion } from "framer-motion";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { mutate: createOrder, isPending } = useCreateOrder();

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    createOrder([{ productId: product.id, quantity: 1 }]);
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
          
          <button
            onClick={handleAddToCart}
            disabled={isPending}
            className="absolute bottom-4 right-4 bg-white text-primary p-3 rounded-full shadow-lg translate-y-12 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 hover:bg-primary hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ShoppingBag className="w-5 h-5" />
          </button>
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
