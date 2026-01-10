import { useEffect } from "react";
import { useLocation } from "wouter";
import AdminDashboard from "./AdminDashboard";

export default function AdminIndex() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    setLocation("/admin/dashboard");
  }, [setLocation]);

  return <AdminDashboard />;
}


