import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "./use-auth";

// Deprecated: Use useAuth().isAdmin directly instead
// This hook is kept for backward compatibility with AdminGuard
export function useAdmin() {
  const { user, isAuthenticated, isLoading, isAdmin } = useAuth();

  return {
    isAdmin,
    isLoading,
    user,
    isAuthenticated,
  };
}

/**
 * Admin Guard Component - Protects admin routes
 */
export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { isAdmin, isLoading: adminLoading } = useAdmin();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();

  const isLoading = adminLoading || authLoading;

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        setLocation("/");
        return;
      }
      if (!isAdmin) {
        setLocation("/"); // Redirect non-admin users to home
        return;
      }
    }
  }, [isAdmin, isLoading, isAuthenticated, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return null; // Will redirect via useEffect
  }

  return <>{children}</>;
}

