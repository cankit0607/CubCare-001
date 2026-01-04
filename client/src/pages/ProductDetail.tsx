import { useRoute, Link } from "wouter";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useProduct, useCreateOrder } from "@/hooks/use-cubcare";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ShoppingBag, Truck, ShieldCheck, RefreshCw } from "lucide-react";
import { ChatWidget } from "@/components/support/ChatWidget";

export default function ProductDetail() {
  const [, params] = useRoute("/product/:id");
  const id = parseInt(params?.id || "0");
  
  const { data: product, isLoading } = useProduct(id);
  const { mutate: createOrder, isPending } = useCreateOrder();

  const handleBuyNow = () => {
    if (product) {
      createOrder([{ productId: product.id, quantity: 1 }]);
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
                  ${(product.price / 100).toFixed(2)}
                </p>
              </div>

              <div className="prose text-muted-foreground leading-relaxed">
                <p>{product.description}</p>
              </div>

              <div className="pt-6 border-t border-border">
                <Button 
                  size="lg" 
                  className="w-full md:w-auto min-w-[200px] h-14 text-lg rounded-full"
                  onClick={handleBuyNow}
                  disabled={isPending}
                >
                  {isPending ? "Processing..." : (
                    <>
                      <ShoppingBag className="mr-2 h-5 w-5" /> Buy Now
                    </>
                  )}
                </Button>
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
