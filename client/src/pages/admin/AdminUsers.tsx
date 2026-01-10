import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Shield, ShieldOff, UserX } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, updateDoc, getDoc } from "firebase/firestore";

interface User {
  id: string;
  email?: string;
  name?: string;
  role?: string;
}

export default function AdminUsers() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    if (!user?.uid) return;

    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        headers: {
          "x-firebase-uid": user.uid,
          "x-firebase-email": user.email || "",
        },
      });

      if (!res.ok) {
        throw new Error("Failed to fetch users");
      }

      const data = await res.json();
      // Also fetch roles from Firestore
      const usersWithRoles = await Promise.all(
        data.map(async (u: User) => {
          if (db) {
            try {
              const userDoc = await getDoc(doc(db, "users", u.id));
              if (userDoc.exists()) {
                return { ...u, role: userDoc.data().role || "user" };
              }
            } catch (error) {
              console.error("Error fetching user role:", error);
            }
          }
          return { ...u, role: "user" };
        })
      );
      setUsers(usersWithRoles);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to fetch users",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const updateUserRole = async (userId: string, role: string) => {
    if (!user?.uid || !db) return;

    try {
      // Update in Firestore
      await updateDoc(doc(db, "users", userId), { role });

      // Update in backend
      await fetch(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-firebase-uid": user.uid,
          "x-firebase-email": user.email || "",
        },
        body: JSON.stringify({ role }),
      });

      toast({
        title: "User Updated",
        description: `User role updated to ${role}.`,
      });
      fetchUsers();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update user",
        variant: "destructive",
      });
    }
  };

  const handlePromoteToAdmin = (userId: string) => {
    if (confirm("Are you sure you want to promote this user to admin?")) {
      updateUserRole(userId, "admin");
    }
  };

  const handleRemoveAdmin = (userId: string) => {
    if (confirm("Are you sure you want to remove admin role from this user?")) {
      updateUserRole(userId, "user");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">User Management</h1>
        <p className="text-gray-600 mt-1">Manage users and their roles</p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {users.map((userItem) => (
            <Card key={userItem.id} className="border-0 shadow-md">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-lg">{userItem.name || userItem.email || "Unknown User"}</h3>
                    <p className="text-sm text-gray-500 mt-1">{userItem.email}</p>
                    <span
                      className={`inline-block mt-2 px-2 py-1 rounded-full text-xs font-bold ${
                        userItem.role === "admin"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {userItem.role === "admin" ? "Admin" : "User"}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    {userItem.role === "admin" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemoveAdmin(userItem.id)}
                        className="rounded-xl"
                      >
                        <ShieldOff className="mr-2 h-4 w-4" />
                        Remove Admin
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePromoteToAdmin(userItem.id)}
                        className="rounded-xl"
                      >
                        <Shield className="mr-2 h-4 w-4" />
                        Promote to Admin
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}


