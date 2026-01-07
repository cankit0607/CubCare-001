import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Eye } from "lucide-react";
import { db } from "@/lib/firebase";
import { collection, query, getDocs, doc, updateDoc, serverTimestamp, orderBy } from "firebase/firestore";

interface Order {
  id: string;
  userId: string;
  status: string;
  totalAmount: number;
  items: Array<{
    id: string;
    name: string;
    price: number;
    quantity: number;
  }>;
  createdAt: any;
}

export default function AdminOrders() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderDetails, setOrderDetails] = useState<Order | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    if (!user?.uid || !db) return;

    setIsLoading(true);
    try {
      const ordersRef = collection(db, "orders");
      const q = query(ordersRef, orderBy("createdAt", "desc"));
      const querySnapshot = await getDocs(q);
      
      const ordersData: Order[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        ordersData.push({
          id: doc.id,
          userId: data.userId || "",
          status: data.status || "pending",
          totalAmount: Number(data.totalAmount) || 0,
          items: data.items || [],
          createdAt: data.createdAt,
        });
      });
      
      setOrders(ordersData);
    } catch (error: any) {
      console.error("Error fetching orders:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to fetch orders",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [user?.uid, toast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const fetchOrderDetails = useCallback(async (orderId: string) => {
    if (!user?.uid || !db) return;

    try {
      const orderRef = doc(db, "orders", orderId);
      const { getDoc } = await import("firebase/firestore");
      const orderDoc = await getDoc(orderRef);
      
      if (orderDoc.exists()) {
        const data = orderDoc.data();
        setOrderDetails({
          id: orderDoc.id,
          userId: data.userId || "",
          status: data.status || "pending",
          totalAmount: Number(data.totalAmount) || 0,
          items: data.items || [],
          createdAt: data.createdAt,
        });
        setSelectedOrderId(orderId);
      }
    } catch (error: any) {
      console.error("Error fetching order details:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to fetch order details",
        variant: "destructive",
      });
    }
  }, [user?.uid, toast]);

  const updateOrderStatus = useCallback(async (orderId: string, status: string) => {
    if (!user?.uid || !db) return;

    setUpdatingOrderId(orderId);
    try {
      const orderRef = doc(db, "orders", orderId);
      await updateDoc(orderRef, {
        status,
        updatedAt: serverTimestamp(),
      });

      // Optimistically update UI
      setOrders(prev => prev.map(order => 
        order.id === orderId ? { ...order, status } : order
      ));
      
      if (orderDetails && orderDetails.id === orderId) {
        setOrderDetails({ ...orderDetails, status });
      }

      queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast({
        title: "Order Updated",
        description: `Order status updated to ${status}.`,
      });
    } catch (error: any) {
      console.error("Error updating order:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update order",
        variant: "destructive",
      });
    } finally {
      setUpdatingOrderId(null);
    }
  }, [user?.uid, orderDetails, queryClient, toast]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-700";
      case "confirmed":
        return "bg-blue-100 text-blue-700";
      case "shipped":
        return "bg-purple-100 text-purple-700";
      case "delivered":
        return "bg-green-100 text-green-700";
      case "cancelled":
        return "bg-red-100 text-red-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Order Management</h1>
        <p className="text-gray-600 mt-1">View and manage all orders</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders List */}
        <div className="lg:col-span-2 space-y-4">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-32 w-full rounded-xl" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <Card className="border-0 shadow-md">
              <CardContent className="p-12 text-center">
                <p className="text-gray-500">No orders found</p>
              </CardContent>
            </Card>
          ) : (
            orders.map((order) => {
              // Handle Firestore timestamp
              const createdAt = order.createdAt?.toDate 
                ? order.createdAt.toDate() 
                : (order.createdAt ? new Date(order.createdAt) : new Date());
              
              return (
                <Card key={order.id} className="border-0 shadow-md">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-bold text-lg">Order #{order.id.slice(0, 8)}</h3>
                        <p className="text-sm text-gray-500 mt-1">
                          {createdAt.toLocaleDateString()}
                        </p>
                        <p className="text-sm text-gray-500">User ID: {order.userId.slice(0, 8)}...</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                        <p className="font-bold text-lg">₹{((order.totalAmount || 0) / 100).toFixed(2)}</p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fetchOrderDetails(order.id)}
                          className="rounded-xl"
                          disabled={updatingOrderId === order.id}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          View
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {/* Order Details / Status Update */}
        <div className="lg:col-span-1">
          {selectedOrderId && orderDetails ? (
            <Card className="border-0 shadow-md sticky top-24">
              <CardHeader>
                <CardTitle>Order #{selectedOrderId.slice(0, 8)}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Update Status</label>
                  <Select
                    value={orderDetails.status}
                    onValueChange={(value) => updateOrderStatus(selectedOrderId, value)}
                    disabled={updatingOrderId === selectedOrderId}
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="confirmed">Confirmed</SelectItem>
                      <SelectItem value="shipped">Shipped</SelectItem>
                      <SelectItem value="delivered">Delivered</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Order Items:</p>
                  {orderDetails.items?.map((item: any, idx: number) => (
                    <div key={idx} className="text-sm text-gray-600 border-b pb-2">
                      <p className="font-medium">{item.name || `Product ${item.id}`}</p>
                      <p>Qty: {item.quantity} × ₹{((Number(item.price) || 0) / 100).toFixed(2)}</p>
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t">
                  <p className="text-sm font-medium">Total: ₹{((orderDetails.totalAmount || 0) / 100).toFixed(2)}</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-0 shadow-md">
              <CardContent className="p-12 text-center">
                <p className="text-gray-500 text-sm">Select an order to view details</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

