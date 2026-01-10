import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { CreditCard, Plus, Trash2, Check } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface PaymentMethod {
  id: string;
  type: "UPI" | "COD" | "CARD";
  upiId?: string;
  cardLast4?: string;
  cardBrand?: string;
  isDefault: boolean;
  label?: string;
}

export default function PaymentMethods() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<Partial<PaymentMethod>>({
    type: "UPI",
    upiId: "",
    label: "",
  });

  useEffect(() => {
    loadPaymentMethods();
  }, [user?.uid]);

  const loadPaymentMethods = async () => {
    if (!user?.uid || !db) {
      setIsLoading(false);
      return;
    }

    try {
      const paymentsRef = doc(db, "payments", user.uid);
      const paymentsDoc = await getDoc(paymentsRef);

      if (paymentsDoc.exists()) {
        const data = paymentsDoc.data();
        setPaymentMethods(data.methods || []);
      }
    } catch (error: any) {
      console.error("Error loading payment methods:", error);
      toast({
        title: "Error",
        description: "Failed to load payment methods.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const savePaymentMethods = async (updatedMethods: PaymentMethod[]) => {
    if (!user?.uid || !db) return;

    try {
      const paymentsRef = doc(db, "payments", user.uid);
      await setDoc(
        paymentsRef,
        {
          userId: user.uid,
          methods: updatedMethods,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setPaymentMethods(updatedMethods);
      toast({
        title: "Success",
        description: "Payment method saved successfully.",
      });
    } catch (error: any) {
      console.error("Error saving payment methods:", error);
      toast({
        title: "Error",
        description: "Failed to save payment method.",
        variant: "destructive",
      });
    }
  };

  const handleAdd = () => {
    setIsAdding(true);
    setFormData({ type: "UPI", upiId: "", label: "" });
  };

  const handleSave = () => {
    if (formData.type === "UPI" && !formData.upiId?.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter UPI ID.",
        variant: "destructive",
      });
      return;
    }

    const updatedMethods = [...paymentMethods];
    const newMethod: PaymentMethod = {
      id: Date.now().toString(),
      type: formData.type || "UPI",
      upiId: formData.type === "UPI" ? formData.upiId : undefined,
      label: formData.label || (formData.type === "UPI" ? formData.upiId : formData.type),
      isDefault: updatedMethods.length === 0,
    };
    updatedMethods.push(newMethod);
    savePaymentMethods(updatedMethods);
    setIsAdding(false);
    setFormData({ type: "UPI", upiId: "", label: "" });
  };

  const handleDelete = (id: string) => {
    const updatedMethods = paymentMethods.filter((m) => m.id !== id);
    if (updatedMethods.length > 0 && paymentMethods.find((m) => m.id === id)?.isDefault) {
      updatedMethods[0].isDefault = true;
    }
    savePaymentMethods(updatedMethods);
  };

  const handleSetDefault = (id: string) => {
    const updatedMethods = paymentMethods.map((m) => ({
      ...m,
      isDefault: m.id === id,
    }));
    savePaymentMethods(updatedMethods);
  };

  return (
    <Card className="rounded-2xl border-0 shadow-md bg-white">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-2xl font-bold text-gray-900">Payment Methods</CardTitle>
            <CardDescription>Manage your payment preferences.</CardDescription>
          </div>
          {!isAdding && (
            <Button onClick={handleAdd} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              Add Payment Method
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Add Form */}
        {isAdding && (
          <Card className="border-2 border-blue-200 bg-blue-50/50">
            <CardContent className="p-6 space-y-4">
              <h3 className="font-bold text-lg">Add Payment Method</h3>
              <Select
                value={formData.type}
                onValueChange={(value: "UPI" | "COD" | "CARD") => setFormData({ ...formData, type: value })}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Payment Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UPI">UPI</SelectItem>
                  <SelectItem value="COD">Cash on Delivery</SelectItem>
                  <SelectItem value="CARD">Credit/Debit Card</SelectItem>
                </SelectContent>
              </Select>

              {formData.type === "UPI" && (
                <Input
                  placeholder="UPI ID (e.g., yourname@paytm)"
                  value={formData.upiId || ""}
                  onChange={(e) => setFormData({ ...formData, upiId: e.target.value })}
                  className="rounded-xl"
                />
              )}

              <Input
                placeholder="Label (Optional, e.g., My PayTM UPI)"
                value={formData.label || ""}
                onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                className="rounded-xl"
              />

              <div className="flex gap-3">
                <Button onClick={handleSave} className="rounded-xl">
                  <Check className="h-4 w-4 mr-2" />
                  Save
                </Button>
                <Button variant="outline" onClick={() => setIsAdding(false)} className="rounded-xl">
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Payment Methods List */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : paymentMethods.length === 0 && !isAdding ? (
          <div className="text-center py-12">
            <CreditCard className="h-16 w-16 mx-auto text-gray-300 mb-4" />
            <h3 className="font-bold text-lg text-gray-900 mb-2">No payment methods</h3>
            <p className="text-gray-500 mb-6">Add a payment method to get started.</p>
            <Button onClick={handleAdd} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              Add Payment Method
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {paymentMethods.map((method) => (
              <Card key={method.id} className={`border-2 ${method.isDefault ? "border-blue-500 bg-blue-50/30" : "border-gray-200"}`}>
                <CardContent className="p-6">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                        <CreditCard className="h-6 w-6 text-blue-600" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-lg">{method.label || method.type}</p>
                          {method.isDefault && (
                            <span className="px-2 py-1 bg-blue-600 text-white text-xs font-bold rounded-full">
                              DEFAULT
                            </span>
                          )}
                        </div>
                        {method.type === "UPI" && method.upiId && (
                          <p className="text-gray-600 text-sm mt-1">{method.upiId}</p>
                        )}
                        {method.type === "COD" && <p className="text-gray-600 text-sm mt-1">Cash on Delivery</p>}
                        {method.type === "CARD" && (
                          <p className="text-gray-600 text-sm mt-1">
                            {method.cardBrand || "Card"} •••• {method.cardLast4 || "0000"}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {!method.isDefault && (
                        <Button variant="outline" size="sm" onClick={() => handleSetDefault(method.id)} className="rounded-xl">
                          Set Default
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(method.id)}
                        className="rounded-xl text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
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


