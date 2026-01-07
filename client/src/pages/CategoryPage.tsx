import { useRoute, useLocation } from "wouter";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ProductCard } from "@/components/products/ProductCard";
import { useProducts } from "@/hooks/use-cubcare";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatWidget } from "@/components/support/ChatWidget";

export default function CategoryPage() {
  const [location] = useLocation();
  const [, params] = useRoute("/category/:category");
  
  // Handle /products route (all products) or /category/:category
  const category = location === "/products" 
    ? undefined 
    : (params?.category as 'clothing' | 'accessories' | 'toys' | undefined);
  
  const { data: products, isLoading, error } = useProducts(category);

  // Capitalize category name
  const title = category 
    ? category.charAt(0).toUpperCase() + category.slice(1)
    : "All Products";
  
  const description = category 
    ? `Browse our exclusive collection of premium ${category}, carefully selected for your little ones.`
    : "Browse our complete collection of premium products, carefully selected for your little ones.";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      
      <main className="flex-grow py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="mb-12 text-center max-w-2xl mx-auto">
            <h1 className="font-display text-4xl font-bold text-primary mb-4">{title}</h1>
            <p className="text-muted-foreground">
              {description}
            </p>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="space-y-4">
                  <Skeleton className="h-[300px] w-full rounded-2xl" />
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-24">
              <h2 className="text-2xl font-bold text-primary mb-2">Oops! Something went wrong.</h2>
              <p className="text-muted-foreground">We couldn't load the products. Please try again later.</p>
            </div>
          ) : products?.length === 0 ? (
            <div className="text-center py-24 bg-secondary/20 rounded-3xl border border-border/50">
              <h2 className="text-2xl font-bold text-primary mb-2">No products found</h2>
              <p className="text-muted-foreground">We're restocking this category soon! Check back later.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
              {products?.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
      <ChatWidget />
    </div>
  );
}
