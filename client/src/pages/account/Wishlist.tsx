import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/hooks/use-wishlist";
import { Link } from "wouter";

export default function Wishlist() {
  const { addItem } = useCart();
  const { wishlistItems, isLoading, removeFromWishlist } = useWishlist();

  const handleAddToCart = (item: any) => {
    // Convert wishlist item to product format for cart
    const product = {
      id: item.productId,
      name: item.name,
      price: item.price,
      imageUrl: item.image,
      category: item.category,
      description: "",
    };
    addItem(product, 1);
  };

  return (
    <Card className="rounded-2xl border-0 shadow-md bg-white">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-900">My Wishlist</CardTitle>
        <CardDescription>Products you've saved for later.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-96 w-full rounded-xl" />
            ))}
          </div>
        ) : wishlistItems.length === 0 ? (
          <div className="text-center py-12">
            <Heart className="h-16 w-16 mx-auto text-gray-300 mb-4" />
            <h3 className="font-bold text-lg text-gray-900 mb-2">Your wishlist is empty</h3>
            <p className="text-gray-500 mb-6">
              Start adding products to your wishlist to save them for later.
            </p>
            <Link href="/products">
              <Button className="rounded-xl">Browse Products</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {wishlistItems.map((item) => (
              <Card key={item.productId} className="rounded-xl border border-gray-200 overflow-hidden">
                <div className="relative">
                  <Link href={`/product/${item.productId}`}>
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-64 object-cover cursor-pointer"
                    />
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-2 right-2 bg-white/90 hover:bg-white"
                    onClick={() => removeFromWishlist(item.productId)}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
                <CardContent className="p-4">
                  <Link href={`/product/${item.productId}`}>
                    <h3 className="font-bold text-lg mb-2 hover:text-primary transition-colors cursor-pointer">
                      {item.name}
                    </h3>
                  </Link>
                  <p className="text-sm text-gray-500 mb-2 capitalize">{item.category}</p>
                  <div className="flex items-center justify-between mt-4">
                    <span className="text-lg font-bold text-primary">
                      ₹{(item.price / 100).toFixed(2)}
                    </span>
                    <Button
                      size="sm"
                      onClick={() => handleAddToCart(item)}
                      className="rounded-xl"
                    >
                      <ShoppingBag className="h-4 w-4 mr-2" />
                      Add to Cart
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
