import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Headphones, Plus, Send } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, addDoc, query, getDocs, orderBy, serverTimestamp, where } from "firebase/firestore";

interface SupportTicket {
  id: string;
  subject: string;
  description: string;
  status: "open" | "resolved" | "closed";
  createdAt: any;
  updatedAt?: any;
}

export default function CustomerSupport() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState({ subject: "", description: "" });

  useEffect(() => {
    loadTickets();
  }, [user?.uid]);

  const loadTickets = async () => {
    if (!user?.uid || !db) {
      setIsLoading(false);
      return;
    }

    try {
      const ticketsRef = collection(db, "supportTickets");
      const q = query(
        ticketsRef,
        where("userId", "==", user.uid),
        orderBy("createdAt", "desc")
      );
      const querySnapshot = await getDocs(q);
      
      const ticketsData: SupportTicket[] = [];
      querySnapshot.forEach((doc) => {
        ticketsData.push({
          id: doc.id,
          ...doc.data(),
        } as SupportTicket);
      });
      
      setTickets(ticketsData);
    } catch (error: any) {
      console.error("Error loading tickets:", error);
      toast({
        title: "Error",
        description: "Failed to load support tickets.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateTicket = async () => {
    if (!formData.subject.trim() || !formData.description.trim()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all fields.",
        variant: "destructive",
      });
      return;
    }

    if (!user?.uid || !db) return;

    try {
      await addDoc(collection(db, "supportTickets"), {
        userId: user.uid,
        subject: formData.subject,
        description: formData.description,
        status: "open",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      toast({
        title: "Ticket Created",
        description: "Your support ticket has been created successfully.",
      });

      setFormData({ subject: "", description: "" });
      setIsCreating(false);
      loadTickets();
    } catch (error: any) {
      console.error("Error creating ticket:", error);
      toast({
        title: "Error",
        description: "Failed to create support ticket.",
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "resolved":
        return "bg-green-100 text-green-700";
      case "closed":
        return "bg-gray-100 text-gray-700";
      default:
        return "bg-yellow-100 text-yellow-700";
    }
  };

  return (
    <Card className="rounded-2xl border-0 shadow-md bg-white">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-2xl font-bold text-gray-900">Customer Support</CardTitle>
            <CardDescription>Create a support ticket or view your existing tickets.</CardDescription>
          </div>
          {!isCreating && (
            <Button onClick={() => setIsCreating(true)} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              New Ticket
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Create Ticket Form */}
        {isCreating && (
          <Card className="border-2 border-blue-200 bg-blue-50/50">
            <CardContent className="p-6 space-y-4">
              <h3 className="font-bold text-lg">Create Support Ticket</h3>
              <Input
                placeholder="Subject *"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                className="rounded-xl"
              />
              <Textarea
                placeholder="Describe your issue *"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="rounded-xl min-h-[120px]"
              />
              <div className="flex gap-3">
                <Button onClick={handleCreateTicket} className="rounded-xl">
                  <Send className="h-4 w-4 mr-2" />
                  Submit Ticket
                </Button>
                <Button variant="outline" onClick={() => setIsCreating(false)} className="rounded-xl">
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tickets List */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : tickets.length === 0 && !isCreating ? (
          <div className="text-center py-12">
            <Headphones className="h-16 w-16 mx-auto text-gray-300 mb-4" />
            <h3 className="font-bold text-lg text-gray-900 mb-2">No support tickets</h3>
            <p className="text-gray-500 mb-6">Create a support ticket if you need assistance.</p>
            <Button onClick={() => setIsCreating(true)} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Ticket
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {tickets.map((ticket) => {
              const createdAt = ticket.createdAt?.toDate 
                ? ticket.createdAt.toDate() 
                : (ticket.createdAt ? new Date(ticket.createdAt) : new Date());
              
              return (
                <Card key={ticket.id} className="border border-gray-200">
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="font-bold text-lg">{ticket.subject}</h3>
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${getStatusColor(ticket.status)}`}>
                            {ticket.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-gray-600 mb-2">{ticket.description}</p>
                        <p className="text-sm text-gray-500">
                          Created: {createdAt.toLocaleDateString()} at {createdAt.toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}


