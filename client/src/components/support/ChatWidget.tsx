import { useState, useEffect, useRef } from "react";
import { MessageCircle, X, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { db } from "@/lib/firebase";
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, where } from "firebase/firestore";

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user, isAuthenticated } = useAuth();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Real-time listener for Firebase messages
  useEffect(() => {
    if (!user?.id || !isOpen) return;

    const q = query(
      collection(db, "messages"),
      where("userId", "==", String(user.id)),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setMessages(msgs);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user?.id, isOpen]);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || !user?.id) return;

    const messageContent = inputValue;
    setInputValue("");

    try {
      await addDoc(collection(db, "messages"), {
        userId: String(user.id),
        content: messageContent,
        sender: 'user',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Error sending message:", err);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-24 right-6 w-80 md:w-96 bg-card border border-border rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col"
            style={{ height: '500px' }}
          >
            {/* Header */}
            <div className="bg-primary p-4 flex justify-between items-center text-primary-foreground">
              <div>
                <h3 className="font-bold">Support Chat</h3>
                <p className="text-xs opacity-80">We typically reply in a few minutes</p>
              </div>
              <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 p-1 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4 bg-secondary/20">
              <div className="space-y-4" ref={scrollRef}>
                {!isLoading && messages?.length === 0 && (
                  <div className="text-center text-muted-foreground text-sm py-8">
                    Send us a message and we'll get back to you shortly!
                  </div>
                )}
                
                {messages?.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "max-w-[80%] rounded-2xl p-3 text-sm",
                      msg.sender === 'user' 
                        ? "bg-primary text-primary-foreground ml-auto rounded-tr-none" 
                        : "bg-white border border-border mr-auto rounded-tl-none text-foreground"
                    )}
                  >
                    {msg.content}
                  </div>
                ))}
                {/* Dummy Welcome Message if no messages */}
                {(!messages || messages.length === 0) && (
                  <div className="bg-white border border-border mr-auto rounded-2xl rounded-tl-none p-3 text-sm max-w-[80%]">
                    Hi there! 👋 How can we help you today?
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Input */}
            <form onSubmit={handleSend} className="p-4 bg-background border-t border-border">
              <div className="flex gap-2">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Type a message..."
                  className="rounded-full bg-secondary/30 border-transparent focus:border-primary"
                />
                <Button 
                  type="submit" 
                  size="icon" 
                  disabled={!inputValue.trim()}
                  className="rounded-full shrink-0"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="fixed bottom-6 right-6 h-14 w-14 bg-primary text-primary-foreground rounded-full shadow-lg flex items-center justify-center z-50 hover:bg-primary/90 transition-colors"
      >
        <MessageCircle className="w-7 h-7" />
      </motion.button>
    </>
  );
}
