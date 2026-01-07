import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, Download } from "lucide-react";
import { useOrders } from "@/hooks/use-cubcare";
import { Link } from "wouter";

export default function MyOrders() {
  const { data: orders, isLoading: ordersLoading } = useOrders();

  const handleDownloadInvoice = (invoiceUrl: string, orderId: string) => {
    if (!invoiceUrl) return;
    
    // Open invoice in new tab for download
    const link = document.createElement("a");
    link.href = invoiceUrl;
    link.target = "_blank";
    link.download = `invoice-${orderId}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Card className="rounded-2xl border-0 shadow-md bg-white">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-900">
          My Orders
        </CardTitle>
        <CardDescription>View your order history and track shipments.</CardDescription>
      </CardHeader>
      <CardContent>
        {ordersLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : orders && Array.isArray(orders) && orders.length > 0 ? (
          <div className="space-y-4">
            {orders.map((order: any) => {
              const createdAt = order.createdAt?.toDate
                ? order.createdAt.toDate()
                : (order.createdAt ? new Date(order.createdAt) : new Date());
              const totalAmount = Number(order.totalAmount) || 0;
              const status = order.status || "pending";
              const invoiceUrl = order.invoiceUrl;

              return (
                <Card
                  key={order.id}
                  className="rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow"
                >
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <Link href={`/account/track-order?orderId=${order.id}`}>
                          <h3 className="font-bold text-lg hover:text-primary transition-colors cursor-pointer">
                            Order #{order.id?.slice(0, 8)}
                          </h3>
                        </Link>
                        <p className="text-sm text-gray-500 mt-1">
                          Placed on {createdAt.toLocaleDateString()}
                        </p>
                        {order.trackingId && (
                          <p className="text-sm text-gray-500 mt-1">
                            Tracking: {order.trackingId}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg">
                          ₹{(totalAmount / 100).toFixed(2)}
                        </p>
                        <span
                          className={`text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-full inline-block mt-1 ${
                            status === "delivered" || status === "DELIVERED"
                              ? "bg-green-100 text-green-700"
                              : status === "shipped" || status === "SHIPPED"
                                ? "bg-blue-100 text-blue-700"
                                : "bg-yellow-100 text-yellow-700"
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                    </div>
                    
                    {/* Invoice Download Button */}
                    {invoiceUrl && (status === "delivered" || status === "DELIVERED") && (
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadInvoice(invoiceUrl, order.id)}
                          className="rounded-xl"
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Download Invoice
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12">
            <Package className="h-16 w-16 mx-auto text-gray-300 mb-4" />
            <h3 className="font-bold text-lg text-gray-900 mb-2">No orders yet</h3>
            <p className="text-gray-500 mb-6">
              Looks like you haven't placed any orders yet.
            </p>
            <Link href="/products">
              <Button className="rounded-xl">Start Shopping</Button>
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
