import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Truck, Package, MapPin, CheckCircle2, XCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useEffect } from "react";

type OrderStatus = "PLACED" | "CONFIRMED" | "SHIPPED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";

interface Order {
  id: string;
  userId: string;
  items: any[];
  totalAmount: number;
  status: OrderStatus;
  trackingId?: string;
  createdAt: any;
  updatedAt?: any;
}

export default function TrackOrderPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [orderId, setOrderId] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Real-time listener for order updates
  useEffect(() => {
    if (!order?.id || !user?.uid || !db) return;

    const orderRef = doc(db, "orders", order.id);
    const unsubscribe = onSnapshot(
      orderRef,
      (doc) => {
        if (doc.exists()) {
          const data = doc.data();
          if (data.userId === user.uid) {
            setOrder({
              id: doc.id,
              ...data,
            } as Order);
          }
        }
      },
      (err) => {
        // Error listening to order updates - handled gracefully
      }
    );

    return () => unsubscribe();
  }, [order?.id, user?.uid]);

  const handleTrack = async () => {
    if (!orderId.trim()) {
      toast({
        title: "Order ID Required",
        description: "Please enter an order ID or tracking ID to track.",
        variant: "destructive",
      });
      return;
    }

    if (!user?.uid || !db) {
      toast({
        title: "Authentication Required",
        description: "Please log in to track orders.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const orderRef = doc(db, "orders", orderId);
      const orderDoc = await getDoc(orderRef);

      if (!orderDoc.exists()) {
        setError("Order not found. Please check your order ID or tracking ID.");
        setOrder(null);
        return;
      }

      const data = orderDoc.data();
      
      // Verify order belongs to user
      if (data.userId !== user.uid) {
        setError("This order does not belong to your account.");
        setOrder(null);
        return;
      }

      setOrder({
        id: orderDoc.id,
        userId: data.userId,
        items: data.items || [],
        totalAmount: data.totalAmount || 0,
        status: data.status || "PLACED",
        trackingId: data.trackingId,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      });
      setError(null);
    } catch (err: any) {
      // Error fetching order - handled by error state
      setError(err.message || "Failed to fetch order. Please try again.");
      setOrder(null);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusSteps = (status: OrderStatus) => {
    const allSteps = [
      { key: "PLACED", label: "Order Placed", icon: Package },
      { key: "CONFIRMED", label: "Confirmed", icon: CheckCircle2 },
      { key: "SHIPPED", label: "Shipped", icon: Truck },
      { key: "OUT_FOR_DELIVERY", label: "Out for Delivery", icon: MapPin },
      { key: "DELIVERED", label: "Delivered", icon: CheckCircle2 },
    ];

    const statusOrder: OrderStatus[] = ["PLACED", "CONFIRMED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"];
    const currentIndex = statusOrder.indexOf(status);
    
    if (status === "CANCELLED") {
      return allSteps.map((step) => ({
        ...step,
        completed: false,
        current: false,
        cancelled: true,
      }));
    }

    return allSteps.map((step, index) => ({
      ...step,
      completed: index <= currentIndex,
      current: index === currentIndex,
      cancelled: false,
    }));
  };

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case "DELIVERED":
        return "text-green-600 bg-green-100";
      case "OUT_FOR_DELIVERY":
        return "text-blue-600 bg-blue-100";
      case "SHIPPED":
        return "text-blue-600 bg-blue-100";
      case "CONFIRMED":
        return "text-purple-600 bg-purple-100";
      case "CANCELLED":
        return "text-red-600 bg-red-100";
      default:
        return "text-yellow-600 bg-yellow-100";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/50 via-white to-purple-50/30 flex flex-col">
      <Navbar />
      
      <main className="flex-grow py-8 md:py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Track Your Order</h1>
            <p className="text-gray-600">Enter your order ID or tracking ID to view the status.</p>
          </div>

          <Card className="rounded-2xl border-0 shadow-md bg-white">
            <CardHeader>
              <CardTitle className="text-2xl font-bold text-gray-900">Track Order</CardTitle>
              <CardDescription>Enter your order ID or tracking ID to track the status of your order.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Order ID Input */}
              <div className="flex gap-3">
                <Input
                  placeholder="Enter Order ID or Tracking ID"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleTrack()}
                  className="rounded-xl flex-1"
                />
                <Button onClick={handleTrack} disabled={isLoading} className="rounded-xl">
                  {isLoading ? "Tracking..." : "Track Order"}
                </Button>
              </div>

              {/* Loading State */}
              {isLoading && (
                <div className="space-y-4">
                  <Skeleton className="h-32 w-full rounded-xl" />
                </div>
              )}

              {/* Error State */}
              {error && !isLoading && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                  <p className="text-red-700 font-medium">{error}</p>
                </div>
              )}

              {/* Order Details */}
              {order && !isLoading && !error && (
                <div className="space-y-6">
                  {/* Order Summary */}
                  <Card className="border border-gray-200">
                    <CardContent className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="font-bold text-lg">Order #{order.id.slice(0, 8)}</h3>
                          {order.trackingId && (
                            <p className="text-sm text-gray-500 mt-1">
                              Tracking ID: {order.trackingId}
                            </p>
                          )}
                          <p className="text-sm text-gray-500 mt-1">
                            Placed on {order.createdAt?.toDate 
                              ? order.createdAt.toDate().toLocaleDateString() 
                              : "N/A"}
                          </p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(order.status)}`}>
                          {order.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-lg font-bold text-gray-900">
                        Total: ₹{(order.totalAmount / 100).toFixed(2)}
                      </p>
                      {order.items && order.items.length > 0 && (
                        <p className="text-sm text-gray-600 mt-2">
                          {order.items.length} item{order.items.length > 1 ? "s" : ""}
                        </p>
                      )}
                    </CardContent>
                  </Card>

                  {/* Status Timeline */}
                  <div>
                    <h4 className="font-bold text-lg mb-4">Order Status Timeline</h4>
                    <div className="relative">
                      {order.status === "CANCELLED" ? (
                        <div className="flex items-center gap-4 p-4 bg-red-50 rounded-xl border border-red-200">
                          <XCircle className="h-8 w-8 text-red-600" />
                          <div>
                            <p className="font-bold text-red-900">Order Cancelled</p>
                            <p className="text-sm text-red-700">This order has been cancelled.</p>
                          </div>
                        </div>
                      ) : (
                        getStatusSteps(order.status).map((step, index) => {
                          const Icon = step.icon;
                          return (
                            <div key={step.key} className="relative flex items-start gap-4 pb-8">
                              {/* Vertical Line */}
                              {index < getStatusSteps(order.status).length - 1 && (
                                <div
                                  className={`absolute left-5 top-10 w-0.5 h-full ${
                                    step.completed ? "bg-green-500" : "bg-gray-300"
                                  }`}
                                />
                              )}
                              
                              {/* Icon */}
                              <div
                                className={`relative z-10 flex items-center justify-center w-10 h-10 rounded-full ${
                                  step.completed
                                    ? "bg-green-500 text-white"
                                    : step.current
                                    ? "bg-blue-500 text-white ring-4 ring-blue-100"
                                    : "bg-gray-200 text-gray-400"
                                }`}
                              >
                                <Icon className="w-5 h-5" />
                              </div>

                              {/* Label */}
                              <div className="flex-1 pt-2">
                                <p
                                  className={`font-medium ${
                                    step.completed || step.current
                                      ? "text-gray-900"
                                      : "text-gray-400"
                                  }`}
                                >
                                  {step.label}
                                </p>
                                {step.current && (
                                  <p className="text-sm text-gray-500 mt-1">Current Status</p>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Empty State */}
              {!order && !isLoading && !error && (
                <div className="text-center py-12">
                  <Truck className="h-16 w-16 mx-auto text-gray-300 mb-4" />
                  <h3 className="font-bold text-lg text-gray-900 mb-2">Track Your Order</h3>
                  <p className="text-gray-500">
                    Enter your order ID or tracking ID above to view the current status and tracking information.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
}

