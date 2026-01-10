import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, Plus, Edit, Trash2, Check } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

interface Address {
  id: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

export default function SavedAddresses() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Address>>({
    fullName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    zipCode: "",
    country: "India",
  });

  useEffect(() => {
    loadAddresses();
  }, [user?.uid]);

  const loadAddresses = async () => {
    if (!user?.uid || !db) {
      setIsLoading(false);
      return;
    }

    try {
      const addressesRef = doc(db, "addresses", user.uid);
      const addressesDoc = await getDoc(addressesRef);

      if (addressesDoc.exists()) {
        const data = addressesDoc.data();
        setAddresses(data.addresses || []);
      }
    } catch (error: any) {
      console.error("Error loading addresses:", error);
      toast({
        title: "Error",
        description: "Failed to load addresses.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const saveAddresses = async (updatedAddresses: Address[]) => {
    if (!user?.uid || !db) return;

    try {
      const addressesRef = doc(db, "addresses", user.uid);
      await setDoc(
        addressesRef,
        {
          userId: user.uid,
          addresses: updatedAddresses,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setAddresses(updatedAddresses);
      toast({
        title: "Success",
        description: "Address saved successfully.",
      });
    } catch (error: any) {
      console.error("Error saving addresses:", error);
      toast({
        title: "Error",
        description: "Failed to save address.",
        variant: "destructive",
      });
    }
  };

  const handleAdd = () => {
    setIsAdding(true);
    setFormData({
      fullName: "",
      phone: "",
      addressLine1: "",
      addressLine2: "",
      city: "",
      state: "",
      zipCode: "",
      country: "India",
    });
  };

  const handleEdit = (address: Address) => {
    setEditingId(address.id);
    setFormData(address);
    setIsAdding(false);
  };

  const handleSave = () => {
    if (!formData.fullName || !formData.phone || !formData.addressLine1 || !formData.city || !formData.state || !formData.zipCode) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    const updatedAddresses = [...addresses];

    if (editingId) {
      // Update existing address
      const index = updatedAddresses.findIndex((a) => a.id === editingId);
      if (index !== -1) {
        updatedAddresses[index] = { ...updatedAddresses[index], ...formData } as Address;
      }
      setEditingId(null);
    } else {
      // Add new address
      const newAddress: Address = {
        id: Date.now().toString(),
        ...formData,
        isDefault: addresses.length === 0, // First address is default
      } as Address;
      updatedAddresses.push(newAddress);
      setIsAdding(false);
    }

    saveAddresses(updatedAddresses);
    setFormData({
      fullName: "",
      phone: "",
      addressLine1: "",
      addressLine2: "",
      city: "",
      state: "",
      zipCode: "",
      country: "India",
    });
  };

  const handleDelete = (id: string) => {
    const updatedAddresses = addresses.filter((a) => a.id !== id);
    // If deleted address was default, make first one default
    if (updatedAddresses.length > 0 && addresses.find((a) => a.id === id)?.isDefault) {
      updatedAddresses[0].isDefault = true;
    }
    saveAddresses(updatedAddresses);
  };

  const handleSetDefault = (id: string) => {
    const updatedAddresses = addresses.map((a) => ({
      ...a,
      isDefault: a.id === id,
    }));
    saveAddresses(updatedAddresses);
  };

  return (
    <Card className="rounded-2xl border-0 shadow-md bg-white">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-2xl font-bold text-gray-900">Saved Addresses</CardTitle>
            <CardDescription>Manage your delivery addresses.</CardDescription>
          </div>
          {!isAdding && !editingId && (
            <Button onClick={handleAdd} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              Add Address
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Add/Edit Form */}
        {(isAdding || editingId) && (
          <Card className="border-2 border-blue-200 bg-blue-50/50">
            <CardContent className="p-6 space-y-4">
              <h3 className="font-bold text-lg">{editingId ? "Edit Address" : "Add New Address"}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  placeholder="Full Name *"
                  value={formData.fullName || ""}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="rounded-xl"
                />
                <Input
                  placeholder="Phone Number *"
                  value={formData.phone || ""}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="rounded-xl"
                />
                <Input
                  placeholder="Address Line 1 *"
                  value={formData.addressLine1 || ""}
                  onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
                  className="rounded-xl md:col-span-2"
                />
                <Input
                  placeholder="Address Line 2 (Optional)"
                  value={formData.addressLine2 || ""}
                  onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                  className="rounded-xl md:col-span-2"
                />
                <Input
                  placeholder="City *"
                  value={formData.city || ""}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="rounded-xl"
                />
                <Input
                  placeholder="State *"
                  value={formData.state || ""}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="rounded-xl"
                />
                <Input
                  placeholder="ZIP Code *"
                  value={formData.zipCode || ""}
                  onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                  className="rounded-xl"
                />
                <Input
                  placeholder="Country *"
                  value={formData.country || "India"}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  className="rounded-xl"
                />
              </div>
              <div className="flex gap-3">
                <Button onClick={handleSave} className="rounded-xl">
                  <Check className="h-4 w-4 mr-2" />
                  Save Address
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsAdding(false);
                    setEditingId(null);
                  }}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Address List */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : addresses.length === 0 && !isAdding ? (
          <div className="text-center py-12">
            <MapPin className="h-16 w-16 mx-auto text-gray-300 mb-4" />
            <h3 className="font-bold text-lg text-gray-900 mb-2">No saved addresses</h3>
            <p className="text-gray-500 mb-6">Add an address to get started.</p>
            <Button onClick={handleAdd} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Address
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {addresses.map((address) => (
              <Card key={address.id} className={`border-2 ${address.isDefault ? "border-blue-500 bg-blue-50/30" : "border-gray-200"}`}>
                <CardContent className="p-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      {address.isDefault && (
                        <span className="inline-block px-2 py-1 bg-blue-600 text-white text-xs font-bold rounded-full mb-2">
                          DEFAULT
                        </span>
                      )}
                      <p className="font-bold text-lg">{address.fullName}</p>
                      <p className="text-gray-600 mt-1">{address.phone}</p>
                      <p className="text-gray-600 mt-2">
                        {address.addressLine1}
                        {address.addressLine2 && `, ${address.addressLine2}`}
                      </p>
                      <p className="text-gray-600">
                        {address.city}, {address.state} {address.zipCode}
                      </p>
                      <p className="text-gray-600">{address.country}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      {!address.isDefault && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSetDefault(address.id)}
                          className="rounded-xl"
                        >
                          Set Default
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(address)}
                        className="rounded-xl"
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(address.id)}
                        className="rounded-xl text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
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


