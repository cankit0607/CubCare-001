import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useRoute, useLocation } from "wouter";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { Package, Truck, CheckCircle, Clock, XCircle, Download } from "lucide-react";
import { cn } from "@/lib/utils";

interface OrderStatus {
  status: string;
  timestamp: Date;
}

interface OrderDetails {
  id: string;
  status: string;
  totalAmount: number;
  createdAt: Date;
  items: any[];
  statusHistory: OrderStatus[];
  invoiceUrl?: string;
  trackingId?: string;
}

export default function TrackOrder() {
  const [, params] = useRoute("/account/track-order");
  const [location] = useLocation();
  const { toast } = useToast();
  const [orderIdInput, setOrderIdInput] = useState<string>("");
  const [orderDetails, setOrderDetails] = useState<OrderDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(location.split('?')[1]);
    const idFromUrl = urlParams.get("orderId");
    if (idFromUrl) {
      setOrderIdInput(idFromUrl);
      fetchOrder(idFromUrl);
    }
  }, [location]);

  const fetchOrder = async (id: string) => {
    if (!id.trim()) {
      setError("Please enter an Order ID.");
      setOrderDetails(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    setOrderDetails(null);

    try {
      if (!db) {
        throw new Error("Firestore is not initialized.");
      }

      const orderRef = doc(db, "orders", id);
      const orderDoc = await getDoc(orderRef);

      if (orderDoc.exists()) {
        const data = orderDoc.data();
        const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();

        // Simulate status history if not present
        const statusHistory: OrderStatus[] = [
          { status: "placed", timestamp: createdAt },
        ];

        if (data.status === "shipped" || data.status === "SHIPPED") {
          statusHistory.push({ status: "shipped", timestamp: new Date(createdAt.getTime() + 2 * 24 * 60 * 60 * 1000) });
        }
        if (data.status === "delivered" || data.status === "DELIVERED") {
          statusHistory.push({ status: "shipped", timestamp: new Date(createdAt.getTime() + 2 * 24 * 60 * 60 * 1000) });
          statusHistory.push({ status: "delivered", timestamp: new Date(createdAt.getTime() + 5 * 24 * 60 * 60 * 1000) });
        }

        setOrderDetails({
          id: orderDoc.id,
          status: data.status || "pending",
          totalAmount: Number(data.totalAmount) || 0,
          createdAt: createdAt,
          items: data.items || [],
          statusHistory: statusHistory,
          invoiceUrl: data.invoiceUrl,
          trackingId: data.trackingId,
        });
      } else {
        setError("Order not found. Please check the ID.");
      }
    } catch (err: any) {
      console.error("Error fetching order:", err);
      setError(err.message || "Failed to fetch order details.");
      toast({
        title: "Error",
        description: err.message || "Failed to fetch order details.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrder(orderIdInput);
  };

  const handleDownloadInvoice = (invoiceUrl: string, orderId: string) => {
    if (!invoiceUrl) {
      toast({
        title: "Invoice Not Available",
        description: "Invoice has not been generated yet. It will be available once the order is delivered.",
        variant: "destructive",
      });
      return;
    }
    
    const link = document.createElement("a");
    link.href = invoiceUrl;
    link.target = "_blank";
    link.download = `invoice-${orderId}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case "placed":
        return <Package className="h-5 w-5 text-blue-600" />;
      case "shipped":
        return <Truck className="h-5 w-5 text-indigo-600" />;
      case "delivered":
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      default:
        return <Clock className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "placed":
        return "text-blue-600";
      case "shipped":
        return "text-indigo-600";
      case "delivered":
        return "text-green-600";
      default:
        return "text-gray-500";
    }
  };

  const orderStatuses = ["placed", "shipped", "delivered"];

  return (
    <Card className="rounded-2xl border-0 shadow-md bg-white">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-900">Track Order</CardTitle>
        <CardDescription>Enter your order ID to get the latest status updates.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleTrack} className="flex gap-2 mb-8">
          <Input
            placeholder="Enter Order ID"
            value={orderIdInput}
            onChange={(e) => setOrderIdInput(e.target.value)}
            className="flex-grow rounded-xl"
            disabled={isLoading}
          />
          <Button type="submit" className="rounded-xl" disabled={isLoading || !orderIdInput.trim()}>
            {isLoading ? "Tracking..." : "Track Order"}
          </Button>
        </form>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-center gap-3 mb-8">
            <XCircle className="h-5 w-5" />
            <span>{error}</span>
          </div>
        )}

        {isLoading && !orderDetails && (
          <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}

        {orderDetails && (
          <div className="space-y-8">
            <Card className="rounded-xl border border-gray-200 shadow-sm">
              <CardContent className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="font-bold text-xl text-gray-900">Order #{orderDetails.id?.slice(0, 8)}</h3>
                    {orderDetails.trackingId && (
                      <p className="text-sm text-gray-500 mt-1">
                        Tracking ID: {orderDetails.trackingId}
                      </p>
                    )}
                    <p className="text-sm text-gray-500 mt-1">
                      Placed on {orderDetails.createdAt.toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`text-sm font-bold uppercase tracking-wider px-3 py-1 rounded-full ${getStatusColor(orderDetails.status).replace('text-', 'bg-').replace('-600', '-100').replace('-500', '-100')} ${getStatusColor(orderDetails.status)}`}>
                    {orderDetails.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm text-gray-700 mb-4">
                  <div>
                    <p className="font-medium">Total Amount:</p>
                    <p>₹{(orderDetails.totalAmount / 100).toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="font-medium">Order Date:</p>
                    <p>{orderDetails.createdAt.toLocaleDateString()}</p>
                  </div>
                </div>
                
                {/* Invoice Download */}
                {orderDetails.invoiceUrl && (orderDetails.status === "delivered" || orderDetails.status === "DELIVERED") && (
                  <div className="pt-4 border-t border-gray-200">
                    <Button
                      variant="outline"
                      onClick={() => handleDownloadInvoice(orderDetails.invoiceUrl!, orderDetails.id)}
                      className="rounded-xl"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download Invoice
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <h3 className="font-bold text-xl text-gray-900 mb-4">Order Timeline</h3>
            <div className="relative pl-4">
              <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-gray-200" />
              {orderStatuses.map((status, index) => {
                const currentStatus = orderDetails.statusHistory.find(s => s.status === status);
                const isActive = orderStatuses.indexOf(orderDetails.status.toLowerCase()) >= index;
                const isCompleted = currentStatus && orderDetails.statusHistory.indexOf(currentStatus) <= orderDetails.statusHistory.findIndex(s => s.status === orderDetails.status.toLowerCase());

                return (
                  <div key={status} className="flex items-start mb-8 relative">
                    <div className={cn(
                      "w-3 h-3 rounded-full absolute left-4 -ml-1.5 top-2.5 z-10",
                      isCompleted ? "bg-blue-600" : "bg-gray-300"
                    )} />
                    <div className="ml-8">
                      <div className="flex items-center gap-2 mb-1">
                        {getStatusIcon(status)}
                        <span className={cn("font-semibold capitalize", getStatusColor(status))}>
                          {status === "placed" ? "Order Placed" : status === "shipped" ? "Order Shipped" : "Order Delivered"}
                        </span>
                      </div>
                      {currentStatus && (
                        <p className="text-sm text-gray-600">
                          {currentStatus.timestamp.toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!orderDetails && !isLoading && !error && (
          <div className="text-center py-12">
            <Truck className="h-16 w-16 mx-auto text-gray-300 mb-4" />
            <h3 className="font-bold text-lg text-gray-900 mb-2">Track Your Order</h3>
            <p className="text-gray-500">
              Enter your order ID above to view the current status and tracking information.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
