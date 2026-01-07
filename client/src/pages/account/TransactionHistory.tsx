import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { History } from "lucide-react";
import { useOrders } from "@/hooks/use-cubcare";

export default function TransactionHistory() {
  const { data: orders, isLoading: ordersLoading } = useOrders();

  // Filter only completed/delivered orders for transaction history
  // Sort by newest first
  const transactions = orders
    ?.filter((order: any) => order.status === "delivered" || order.status === "DELIVERED" || order.status === "completed")
    .sort((a: any, b: any) => {
      const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : (a.createdAt ? new Date(a.createdAt) : new Date(0));
      const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : (b.createdAt ? new Date(b.createdAt) : new Date(0));
      return dateB.getTime() - dateA.getTime();
    }) || [];

  return (
    <Card className="rounded-2xl border-0 shadow-md bg-white">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-900">Transaction History</CardTitle>
        <CardDescription>View your completed transactions and order history.</CardDescription>
      </CardHeader>
      <CardContent>
        {ordersLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="text-center py-12">
            <History className="h-16 w-16 mx-auto text-gray-300 mb-4" />
            <h3 className="font-bold text-lg text-gray-900 mb-2">No transactions yet</h3>
            <p className="text-gray-500">Your completed transactions will appear here.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {transactions.map((order: any) => {
              const createdAt = order.createdAt?.toDate 
                ? order.createdAt.toDate() 
                : (order.createdAt ? new Date(order.createdAt) : new Date());
              const totalAmount = Number(order.totalAmount) || 0;
              const paymentMethod = order.paymentMethod || "Cash on Delivery";
              const paymentStatus = paymentMethod === "Cash on Delivery" ? "COD" : "PAID";
              
              return (
                <Card key={order.id} className="border border-gray-200 hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h3 className="font-bold text-lg">Order #{order.id?.slice(0, 8)}</h3>
                        <p className="text-sm text-gray-500 mt-1">
                          {createdAt.toLocaleDateString()} at {createdAt.toLocaleTimeString()}
                        </p>
                        <div className="flex items-center gap-4 mt-3">
                          <div>
                            <span className="text-xs text-gray-500">Payment Method:</span>
                            <p className="text-sm text-gray-700 font-medium">{paymentMethod}</p>
                          </div>
                          <div>
                            <span className="text-xs text-gray-500">Payment Status:</span>
                            <span className={`text-sm font-medium ml-2 ${
                              paymentStatus === "PAID" ? "text-green-600" : "text-blue-600"
                            }`}>
                              {paymentStatus}
                            </span>
                          </div>
                          <div>
                            <span className="text-xs text-gray-500">Order Status:</span>
                            <span className="text-sm font-medium text-green-600 ml-2">
                              {order.status === "delivered" || order.status === "DELIVERED" ? "DELIVERED" : "COMPLETED"}
                            </span>
                          </div>
                        </div>
                        {order.items && order.items.length > 0 && (
                          <p className="text-sm text-gray-600 mt-2">
                            {order.items.length} item{order.items.length > 1 ? "s" : ""}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg text-green-600">₹{(totalAmount / 100).toFixed(2)}</p>
                        <span className="text-xs text-green-600 font-medium mt-1 block">Completed</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
