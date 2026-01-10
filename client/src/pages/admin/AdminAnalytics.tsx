import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, orderBy, limit, doc, getDoc } from "firebase/firestore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  DollarSign, 
  ShoppingCart, 
  Users, 
  TrendingUp,
  FileText,
  Calendar,
  CheckCircle,
  XCircle,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface AnalyticsData {
  totalRevenue: number;
  ordersToday: number;
  ordersThisMonth: number;
  totalGST: number;
  totalCustomers: number;
  repeatCustomers: number;
  avgOrderValue: number;
}

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884d8"];

export default function AdminAnalytics() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [orderStatusData, setOrderStatusData] = useState<any[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    if (!db) {
      setIsLoading(false);
      return;
    }

    try {
      // Try to fetch cached analytics first
      const analyticsDoc = await getDoc(doc(db, "analytics", "summary"));
      let cachedAnalytics: AnalyticsData | null = null;

      if (analyticsDoc.exists()) {
        cachedAnalytics = analyticsDoc.data() as AnalyticsData;
        setAnalytics(cachedAnalytics);
      }

      // Fetch all orders for detailed analytics
      const ordersSnapshot = await getDocs(collection(db, "orders"));
      const orders = ordersSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      // Calculate real-time analytics
      const now = new Date();
      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);
      const startOfMonth = new Date(now);
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      // Revenue calculations
      const deliveredOrders = orders.filter((o: any) => 
        o.status === "DELIVERED" || o.status === "delivered"
      );
      const totalRevenue = deliveredOrders.reduce(
        (sum: number, o: any) => sum + (Number(o.totalAmount) || 0),
        0
      );

      // Orders count
      const ordersToday = orders.filter((o: any) => {
        const createdAt = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
        return createdAt >= startOfDay;
      }).length;

      const ordersThisMonth = orders.filter((o: any) => {
        const createdAt = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
        return createdAt >= startOfMonth;
      }).length;

      // GST
      const totalGST = deliveredOrders.reduce(
        (sum: number, o: any) => sum + (Number(o.gst?.totalGst) || 0),
        0
      );

      // Customers
      const userIds = new Set(orders.map((o: any) => o.userId));
      const totalCustomers = userIds.size;

      // Repeat customers
      const customerOrderCounts = new Map<string, number>();
      orders.forEach((o: any) => {
        const count = customerOrderCounts.get(o.userId) || 0;
        customerOrderCounts.set(o.userId, count + 1);
      });
      const repeatCustomers = Array.from(customerOrderCounts.values())
        .filter(count => count > 1).length;

      // Average order value
      const avgOrderValue = deliveredOrders.length > 0
        ? totalRevenue / deliveredOrders.length
        : 0;

      const calculatedAnalytics: AnalyticsData = {
        totalRevenue,
        ordersToday,
        ordersThisMonth,
        totalGST,
        totalCustomers,
        repeatCustomers,
        avgOrderValue,
      };

      setAnalytics(calculatedAnalytics);

      // Prepare chart data
      prepareChartData(orders);

      setIsLoading(false);
    } catch (error) {
      console.error("Error fetching analytics:", error);
      setIsLoading(false);
    }
  };

  const prepareChartData = (orders: any[]) => {
    // Revenue by day (last 7 days)
    const revenueByDay: { [key: string]: number } = {};
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - i);
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }).reverse();

    last7Days.forEach(day => {
      revenueByDay[day] = 0;
    });

    orders.forEach((order: any) => {
      if (order.status === "DELIVERED" || order.status === "delivered") {
        const createdAt = order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt);
        const dayKey = createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        if (revenueByDay.hasOwnProperty(dayKey)) {
          revenueByDay[dayKey] += Number(order.totalAmount) || 0;
        }
      }
    });

    setRevenueData(
      Object.entries(revenueByDay).map(([date, revenue]) => ({
        date,
        revenue: revenue / 100, // Convert to rupees
      }))
    );

    // Order status distribution
    const statusCounts: { [key: string]: number } = {
      PLACED: 0,
      CONFIRMED: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
    };

    orders.forEach((order: any) => {
      const status = (order.status || "PLACED").toUpperCase();
      if (statusCounts.hasOwnProperty(status)) {
        statusCounts[status]++;
      } else {
        statusCounts["PLACED"]++;
      }
    });

    setOrderStatusData(
      Object.entries(statusCounts).map(([status, count]) => ({
        name: status,
        value: count,
      }))
    );

    // Top products (simplified - count by item name)
    const productCounts: { [key: string]: number } = {};
    orders.forEach((order: any) => {
      (order.items || []).forEach((item: any) => {
        const name = item.name || "Unknown";
        productCounts[name] = (productCounts[name] || 0) + (item.quantity || 0);
      });
    });

    setTopProducts(
      Object.entries(productCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }))
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Analytics Dashboard</h1>
        <p className="text-gray-600">Comprehensive business insights and metrics</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="rounded-xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{((analytics?.totalRevenue || 0) / 100).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              From {analytics?.ordersThisMonth || 0} orders this month
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Orders Today</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics?.ordersToday || 0}</div>
            <p className="text-xs text-muted-foreground">
              {analytics?.ordersThisMonth || 0} this month
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Customers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics?.totalCustomers || 0}</div>
            <p className="text-xs text-muted-foreground">
              {analytics?.repeatCustomers || 0} repeat customers
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">GST Collected</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{((analytics?.totalGST || 0) / 100).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              From all delivered orders
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Additional Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Average Order Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{((analytics?.avgOrderValue || 0) / 100).toFixed(2)}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Repeat Customers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics?.repeatCustomers || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {analytics?.totalCustomers 
                ? ((analytics.repeatCustomers / analytics.totalCustomers) * 100).toFixed(1)
                : 0}% of total
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Orders This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics?.ordersThisMonth || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Chart */}
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Revenue Trend (Last 7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip formatter={(value: number) => `₹${value.toFixed(2)}`} />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="#8884d8" 
                  strokeWidth={2}
                  name="Revenue (₹)"
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Order Status Distribution */}
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Order Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={orderStatusData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {orderStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top Products */}
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle>Top Selling Products</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topProducts}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="count" fill="#8884d8" name="Quantity Sold" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}


