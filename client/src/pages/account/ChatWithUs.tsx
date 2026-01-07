import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageCircle, Send } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, where } from "firebase/firestore";
import { useMessages, useSendMessage } from "@/hooks/use-cubcare";

export default function ChatWithUs() {
  const { user } = useAuth();
  const [inputValue, setInputValue] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { data: backendMessages, isLoading: isLoadingBackend } = useMessages();
  const { mutate: sendMessage } = useSendMessage();
  const [firebaseMessages, setFirebaseMessages] = useState<any[]>([]);
  const [isLoadingFirebase, setIsLoadingFirebase] = useState(true);

  const messages = (backendMessages && backendMessages.length > 0) ? backendMessages : firebaseMessages;
  const isLoading = isLoadingBackend || (isLoadingFirebase && !backendMessages);

  // Real-time listener for Firebase messages
  useEffect(() => {
    if (!user?.uid || !db) {
      setIsLoadingFirebase(false);
      return;
    }

    try {
      const q = query(
        collection(db, "messages"),
        where("userId", "==", String(user.uid)),
        orderBy("createdAt", "asc")
      );

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const msgs = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
          setFirebaseMessages(msgs);
          setIsLoadingFirebase(false);
        },
        (error: any) => {
          if (error.code === "permission-denied") {
            console.warn("⚠️ Firestore permission denied. Check security rules.");
          } else {
            console.warn("⚠️ Firebase listener error:", error.message || error);
          }
          setIsLoadingFirebase(false);
        }
      );

      return () => unsubscribe();
    } catch (error) {
      console.warn("Firebase query error:", error);
      setIsLoadingFirebase(false);
    }
  }, [user?.uid, db]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || !user?.uid) return;

    const messageContent = inputValue;
    setInputValue("");

    try {
      sendMessage({ content: messageContent });
    } catch (error) {
      if (db) {
        try {
          await addDoc(collection(db, "messages"), {
            userId: String(user.uid),
            content: messageContent,
            sender: 'user',
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          console.error("Error sending message:", err);
        }
      }
    }
  };

  return (
    <Card className="rounded-2xl border-0 shadow-md bg-white">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-900">Chat With Us</CardTitle>
        <CardDescription>Get instant support from our team.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="border border-gray-200 rounded-xl overflow-hidden h-[500px] flex flex-col">
          {/* Messages Area */}
          <ScrollArea className="flex-1 p-4" ref={scrollRef}>
            {isLoading ? (
              <div className="space-y-4">
                <div className="flex justify-start">
                  <div className="bg-gray-100 rounded-xl p-3 max-w-xs">
                    <div className="h-4 bg-gray-300 rounded w-32 animate-pulse" />
                  </div>
                </div>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <MessageCircle className="h-16 w-16 text-gray-300 mb-4" />
                <h3 className="font-bold text-lg text-gray-900 mb-2">Start a Conversation</h3>
                <p className="text-gray-500">Send a message to get started with our support team.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((msg: any) => {
                  const createdAt = msg.createdAt?.toDate 
                    ? msg.createdAt.toDate() 
                    : (msg.createdAt ? new Date(msg.createdAt) : new Date());
                  const isUser = msg.sender === 'user' || !msg.sender;
                  
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-xs lg:max-w-md rounded-xl p-3 ${
                          isUser
                            ? "bg-blue-600 text-white"
                            : "bg-gray-100 text-gray-900"
                        }`}
                      >
                        <p className="text-sm">{msg.content}</p>
                        <p className={`text-xs mt-1 ${isUser ? "text-blue-100" : "text-gray-500"}`}>
                          {createdAt.toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>

          {/* Input Area */}
          <form onSubmit={handleSend} className="border-t border-gray-200 p-4">
            <div className="flex gap-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Type your message..."
                className="rounded-xl flex-1"
              />
              <Button type="submit" disabled={!inputValue.trim()} className="rounded-xl">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}

