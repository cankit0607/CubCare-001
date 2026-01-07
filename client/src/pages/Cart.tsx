import { useLocation, Link } from "wouter";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ChatWidget } from "@/components/support/ChatWidget";
import { useCart } from "@/contexts/CartContext";
import { useCreateOrder } from "@/hooks/use-cubcare";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { LoginDialog } from "@/components/auth/LoginDialog";
import { useState, useCallback } from "react";

export default function Cart() {
  const [, setLocation] = useLocation();
  const { items, updateQuantity, removeItem, clearCart, getTotalPrice } = useCart();
  const { isAuthenticated, user } = useAuth();
  const { mutate: createOrder, isPending: isPlacingOrder } = useCreateOrder();
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleCheckout = () => {
    // Validation: Check if user is logged in
    if (!isAuthenticated || !user?.uid) {
      setIsLoginDialogOpen(true);
      return;
    }

    // Validation: Check if cart is empty
    if (items.length === 0) {
      return;
    }

    // Prevent duplicate clicks
    if (isProcessing || isPlacingOrder) {
      return;
    }

    // Calculate subtotal and validate
    const subtotal = getTotalPrice();
    if (isNaN(subtotal) || subtotal <= 0) {
      return;
    }

    setIsProcessing(true);

    // Map items with proper number conversion
    const orderItems = items.map((item) => ({
      productId: Number(item.productId) || 0,
      quantity: Number(item.quantity) || 1,
    })).filter(item => item.productId > 0 && item.quantity > 0);

    if (orderItems.length === 0) {
      setIsProcessing(false);
      return;
    }

    createOrder(orderItems, {
      onSuccess: () => {
        clearCart();
        setIsProcessing(false);
        setLocation("/account?section=orders");
      },
      onError: () => {
        setIsProcessing(false);
      },
    });
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <main className="flex-grow py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center py-24">
              <ShoppingBag className="h-24 w-24 mx-auto text-muted-foreground/30 mb-6" />
              <h1 className="font-display text-3xl font-bold text-primary mb-4">Your Cart is Empty</h1>
              <p className="text-muted-foreground mb-8">Add some products to get started!</p>
              <Link href="/products">
                <Button size="lg" className="rounded-full px-8">
                  Browse Products <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </main>
        <Footer />
        <ChatWidget />
      </div>
    );
  }

  const totalPrice = getTotalPrice();
  // Ensure totalPrice is never NaN
  const safeTotalPrice = isNaN(totalPrice) ? 0 : totalPrice;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <main className="flex-grow py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="font-display text-4xl font-bold text-primary mb-8">Shopping Cart</h1>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Cart Items */}
            <div className="lg:col-span-2 space-y-4">
              {items.map((item) => (
                <Card key={item.productId} className="rounded-2xl">
                  <CardContent className="p-6">
                    <div className="flex gap-6">
                      {/* Product Image */}
                      <Link href={`/product/${item.productId}`}>
                        <div className="relative w-24 h-24 md:w-32 md:h-32 rounded-xl overflow-hidden bg-secondary/30 flex-shrink-0 cursor-pointer">
                          <img
                            src={item.product.imageUrl}
                            alt={item.product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </Link>

                      {/* Product Details */}
                      <div className="flex-grow flex flex-col">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <Link href={`/product/${item.productId}`}>
                              <h3 className="font-display text-lg font-bold text-primary hover:text-primary/80 transition-colors cursor-pointer">
                                {item.product.name}
                              </h3>
                            </Link>
                            <p className="text-sm text-muted-foreground capitalize">{item.product.category}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeItem(item.productId)}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>

                        {/* Quantity Controls */}
                        <div className="mt-auto flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-full"
                              onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                            >
                              <Minus className="h-4 w-4" />
                            </Button>
                            <span className="text-lg font-semibold w-8 text-center">{item.quantity}</span>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-full"
                              onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                          <div className="text-right">
                            <p className="text-xl font-bold text-primary">
                              ₹{((Number(item.price) || 0) * (Number(item.quantity) || 0) / 100).toFixed(2)}
                            </p>
                            {item.quantity > 1 && (
                              <p className="text-sm text-muted-foreground">
                                ₹{((Number(item.price) || 0) / 100).toFixed(2)} each
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-1">
              <Card className="rounded-2xl sticky top-24">
                <CardHeader>
                  <CardTitle className="font-display text-2xl">Order Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal ({items.length} items)</span>
                      <span className="font-medium">₹{(safeTotalPrice / 100).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Shipping</span>
                      <span className="font-medium">Free</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between text-lg font-bold">
                      <span>Total</span>
                      <span className="text-primary">₹{(safeTotalPrice / 100).toFixed(2)}</span>
                    </div>
                  </div>

                  <Button
                    onClick={handleCheckout}
                    disabled={isPlacingOrder || isProcessing || items.length === 0}
                    className="w-full rounded-full h-12 text-lg"
                    size="lg"
                  >
                    {isPlacingOrder || isProcessing ? (
                      "Placing order..."
                    ) : items.length === 0 ? (
                      "Cart is Empty"
                    ) : isAuthenticated ? (
                      <>
                        Proceed to Checkout <ArrowRight className="ml-2 h-4 w-4" />
                      </>
                    ) : (
                      "Sign In to Checkout"
                    )}
                  </Button>

                  {!isAuthenticated && (
                    <p className="text-xs text-center text-muted-foreground">
                      You need to be signed in to place an order
                    </p>
                  )}

                  <Link href="/products">
                    <Button variant="outline" className="w-full rounded-full">
                      Continue Shopping
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

      <Footer />
      <ChatWidget />
      <LoginDialog open={isLoginDialogOpen} onOpenChange={setIsLoginDialogOpen} />
    </div>
  );
}

