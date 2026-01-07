import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, Home } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex flex-col bg-background">
      <Navbar />
      <div className="flex-grow flex items-center justify-center py-16">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-16 w-16 text-primary mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-primary mb-2">404</h1>
            <h2 className="text-xl font-semibold text-primary mb-4">Page Not Found</h2>
            <p className="text-sm text-muted-foreground mb-6">
              The page you're looking for doesn't exist.
            </p>
            <Link href="/">
              <Button className="rounded-full">
                <Home className="mr-2 h-4 w-4" /> Back to Home
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
      <Footer />
    </div>
  );
}
