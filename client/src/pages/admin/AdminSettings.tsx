import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminSettings() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600 mt-1">Manage admin panel settings</p>
      </div>

      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle>Admin Settings</CardTitle>
          <CardDescription>Configure your admin panel preferences</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500">Settings panel coming soon...</p>
        </CardContent>
      </Card>
    </div>
  );
}


