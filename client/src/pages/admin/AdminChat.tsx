import { useState, useEffect, useRef } from "react";
import { db, storage } from "@/lib/firebase";
import { 
  collection, 
  getDocs, 
  query, 
  orderBy, 
  onSnapshot,
  doc,
  getDoc,
  addDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
  Timestamp,
  where
} from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  MessageCircle, 
  Send, 
  Paperclip, 
  Image as ImageIcon, 
  FileText,
  Check,
  CheckCheck,
  X,
  CheckCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Chat {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  lastMessage: string;
  status: "open" | "closed";
  unreadCount: number;
  updatedAt: Timestamp | Date;
}

interface Message {
  id: string;
  text?: string;
  fileUrl?: string;
  fileType?: "image" | "pdf";
  senderId: string;
  senderRole: "user" | "admin" | "bot";
  createdAt: Timestamp | Date;
  seen: boolean;
  botConfidence?: number;
  needsAdmin?: boolean;
  botContextUsed?: {
    ordersCount?: number;
    productsCount?: number;
    hasPolicies?: boolean;
    usesRealData?: boolean;
  };
}

export default function AdminChat() {
  const { user: adminUser } = useAuth();
  const { toast } = useToast();
  const [chats, setChats] = useState<Chat[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [botEnabled, setBotEnabled] = useState(true);
  const [showBotSettings, setShowBotSettings] = useState(false);

  // Load all chats
  useEffect(() => {
    if (!db) return;

    const chatsRef = collection(db, "supportChats");
    const q = query(chatsRef, orderBy("updatedAt", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const chatsData: Chat[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          updatedAt: doc.data().updatedAt?.toDate ? doc.data().updatedAt.toDate() : new Date(doc.data().updatedAt),
        })) as Chat[];
        setChats(chatsData);
        setIsLoading(false);
      },
      (error) => {
        console.error("Error loading chats:", error);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Load messages for selected chat
  useEffect(() => {
    if (!selectedChatId || !db) {
      setMessages([]);
      return;
    }

    const messagesRef = collection(db, "supportChats", selectedChatId, "messages");
    const q = query(messagesRef, orderBy("createdAt", "asc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const msgs: Message[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate ? doc.data().createdAt.toDate() : new Date(doc.data().createdAt),
        })) as Message[];
        setMessages(msgs);

        // Mark admin messages as seen
        const unseenAdminMessages = msgs.filter(
          msg => msg.senderRole === "admin" && !msg.seen
        );
        if (unseenAdminMessages.length > 0) {
          unseenAdminMessages.forEach(msg => {
            const msgRef = doc(db, "supportChats", selectedChatId, "messages", msg.id);
            updateDoc(msgRef, { seen: true }).catch(console.error);
          });
        }

        // Reset unread count
        const chatRef = doc(db, "supportChats", selectedChatId);
        updateDoc(chatRef, { unreadCount: 0 }).catch(console.error);
      },
      (error) => {
        console.error("Error loading messages:", error);
      }
    );

    return () => unsubscribe();
  }, [selectedChatId]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = file.type.startsWith("image/") ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxSize) {
      toast({
        title: "File Too Large",
        description: `File must be less than ${maxSize / 1024 / 1024}MB`,
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
  };

  const uploadFile = async (file: File, chatId: string): Promise<string> => {
    if (!storage) throw new Error("Storage not available");

    const fileName = `${Date.now()}_${file.name}`;
    const storageRef = ref(storage, `supportChats/${chatId}/${fileName}`);

    return new Promise((resolve, reject) => {
      const uploadTask = uploadBytesResumable(storageRef, file);
      setIsUploading(true);

      uploadTask.on(
        "state_changed",
        () => {}, // Progress handled elsewhere if needed
        (error) => reject(error),
        async () => {
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            setIsUploading(false);
            resolve(downloadURL);
          } catch (error) {
            setIsUploading(false);
            reject(error);
          }
        }
      );
    });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChatId || !adminUser?.uid || !message.trim() && !selectedFile) return;

    const textToSend = message.trim();
    const fileToUpload = selectedFile;
    setMessage("");
    setSelectedFile(null);
    setIsSending(true);

    try {
      let fileUrl: string | undefined;
      let fileType: "image" | "pdf" | undefined;

      if (fileToUpload && storage) {
        try {
          fileUrl = await uploadFile(fileToUpload, selectedChatId);
          fileType = fileToUpload.type.startsWith("image/") ? "image" : "pdf";
        } catch (error: any) {
          toast({
            title: "Upload Failed",
            description: "Failed to upload file.",
            variant: "destructive",
          });
          setMessage(textToSend);
          setSelectedFile(fileToUpload);
          setIsSending(false);
          return;
        }
      }

      const messagesRef = collection(db, "supportChats", selectedChatId, "messages");
      await addDoc(messagesRef, {
        text: textToSend || undefined,
        fileUrl: fileUrl || undefined,
        fileType: fileType || undefined,
        senderId: adminUser.uid,
        senderRole: "admin",
        createdAt: serverTimestamp(),
        seen: false,
      });

      // Update chat
      const chatRef = doc(db, "supportChats", selectedChatId);
      await updateDoc(chatRef, {
        lastMessage: textToSend || "[File]",
        updatedAt: serverTimestamp(),
        status: "open",
      });

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error: any) {
      console.error("Error sending message:", error);
      toast({
        title: "Error",
        description: "Failed to send message.",
        variant: "destructive",
      });
      setMessage(textToSend);
      setSelectedFile(fileToUpload);
    } finally {
      setIsSending(false);
    }
  };

  const handleCloseChat = async (chatId: string) => {
    if (!db) return;

    try {
      const chatRef = doc(db, "supportChats", chatId);
      await updateDoc(chatRef, {
        status: "closed",
        updatedAt: serverTimestamp(),
      });
      toast({
        title: "Chat Closed",
        description: "Chat has been marked as closed.",
      });
    } catch (error) {
      console.error("Error closing chat:", error);
      toast({
        title: "Error",
        description: "Failed to close chat.",
        variant: "destructive",
      });
    }
  };

  const formatTime = (date: Date | Timestamp) => {
    const d = date instanceof Date ? date : date.toDate();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (date: Date | Timestamp) => {
    const d = date instanceof Date ? date : date.toDate();
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
    return d.toLocaleDateString();
  };

  const selectedChat = chats.find(c => c.id === selectedChatId);

  // Load bot config
  useEffect(() => {
    if (!db) return;

    const configRef = doc(db, "botConfig", "global");
    const unsubscribe = onSnapshot(
      configRef,
      (snap) => {
        if (snap.exists()) {
          setBotEnabled(snap.data().enabled !== false);
        }
      },
      (error) => {
        console.error("Error loading bot config:", error);
      }
    );

    return () => unsubscribe();
  }, [db]);

  const toggleBot = async () => {
    if (!db) return;

    try {
      const configRef = doc(db, "botConfig", "global");
      await updateDoc(configRef, {
        enabled: !botEnabled,
        updatedAt: serverTimestamp(),
      });
      setBotEnabled(!botEnabled);
      toast({
        title: botEnabled ? "Bot Disabled" : "Bot Enabled",
        description: `AI bot is now ${!botEnabled ? "enabled" : "disabled"}.`,
      });
    } catch (error) {
      // Create config if it doesn't exist
      try {
        await setDoc(doc(db, "botConfig", "global"), {
          enabled: !botEnabled,
          updatedAt: serverTimestamp(),
        });
        setBotEnabled(!botEnabled);
        toast({
          title: botEnabled ? "Bot Disabled" : "Bot Enabled",
          description: `AI bot is now ${!botEnabled ? "enabled" : "disabled"}.`,
        });
      } catch (createError) {
        console.error("Error toggling bot:", createError);
        toast({
          title: "Error",
          description: "Failed to toggle bot.",
          variant: "destructive",
        });
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Support Chats</h1>
          <p className="text-gray-600">Manage customer support conversations</p>
        </div>
        <Button
          variant={botEnabled ? "default" : "outline"}
          onClick={toggleBot}
          className="rounded-xl"
        >
          <Bot className="h-4 w-4 mr-2" />
          AI Bot: {botEnabled ? "ON" : "OFF"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
        {/* Chat List */}
        <Card className="rounded-xl overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Active Chats</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[calc(100vh-280px)]">
              {isLoading ? (
                <div className="p-4 space-y-2">
                  {[1, 2, 3].map(i => (
                    <Skeleton key={i} className="h-20 w-full" />
                  ))}
                </div>
              ) : chats.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <MessageCircle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>No chats yet</p>
                </div>
              ) : (
                <div className="divide-y">
                  {chats.map((chat) => (
                    <button
                      key={chat.id}
                      onClick={() => setSelectedChatId(chat.id)}
                      className={cn(
                        "w-full p-4 text-left hover:bg-gray-50 transition-colors",
                        selectedChatId === chat.id && "bg-blue-50 border-l-4 border-blue-600"
                      )}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-900 truncate">
                            {chat.userName || chat.userEmail}
                          </p>
                          <p className="text-sm text-gray-500 truncate">
                            {chat.userEmail}
                          </p>
                        </div>
                        {chat.unreadCount > 0 && (
                          <span className="ml-2 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                            {chat.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 truncate mb-1">
                        {chat.lastMessage || "No messages"}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-400">
                          {formatDate(chat.updatedAt)}
                        </span>
                        <span className={cn(
                          "text-xs px-2 py-0.5 rounded-full",
                          chat.status === "open"
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-700"
                        )}>
                          {chat.status}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Chat Window */}
        <Card className="lg:col-span-2 rounded-xl overflow-hidden flex flex-col">
          {selectedChat ? (
            <>
              <CardHeader className="pb-3 border-b flex-shrink-0">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg">
                      {selectedChat.userName || selectedChat.userEmail}
                    </CardTitle>
                    <p className="text-sm text-gray-500">{selectedChat.userEmail}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        if (!db || !selectedChat.id) return;
                        try {
                          const chatRef = doc(db, "supportChats", selectedChat.id);
                          await updateDoc(chatRef, {
                            botDisabled: true,
                            updatedAt: serverTimestamp(),
                          });
                          toast({
                            title: "Chat Taken Over",
                            description: "Bot disabled for this chat. You're now handling it.",
                          });
                        } catch (error) {
                          console.error("Error taking over chat:", error);
                          toast({
                            title: "Error",
                            description: "Failed to take over chat.",
                            variant: "destructive",
                          });
                        }
                      }}
                      className="rounded-xl"
                      title="Take over chat from bot"
                    >
                      <Bot className="h-4 w-4 mr-2" />
                      Take Over
                    </Button>
                    {selectedChat.status === "open" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCloseChat(selectedChat.id)}
                        className="rounded-xl"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Close Chat
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="flex-1 flex flex-col p-0 min-h-0">
                {/* Messages */}
                <ScrollArea className="flex-1 p-4 bg-gray-50">
                  <div className="space-y-3" ref={scrollRef}>
                    {messages.length === 0 ? (
                      <div className="text-center text-gray-500 py-8">
                        No messages yet. Start the conversation!
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isAdmin = msg.senderRole === "admin";
                        const isBot = msg.senderRole === "bot";
                        const timestamp = msg.createdAt instanceof Date 
                          ? msg.createdAt 
                          : (msg.createdAt as Timestamp).toDate();

                        return (
                          <div
                            key={msg.id}
                            className={cn(
                              "flex items-end gap-2",
                              isAdmin ? "flex-row-reverse" : "flex-row"
                            )}
                          >
                            {isBot && (
                              <div className="h-8 w-8 rounded-full bg-gray-400 flex items-center justify-center text-white text-xs font-bold shrink-0">
                                🤖
                              </div>
                            )}
                            <div
                              className={cn(
                                "max-w-[75%] rounded-2xl px-4 py-2 text-sm shadow-sm",
                                isAdmin
                                  ? "bg-blue-500 text-white rounded-tr-none"
                                  : isBot
                                  ? "bg-gray-200 text-gray-900 rounded-tl-none border border-gray-300"
                                  : "bg-white text-gray-900 rounded-tl-none border border-gray-200"
                              )}
                            >
                              {isBot && (
                                <div className="text-xs font-semibold text-gray-600 mb-1">
                                  CubCare Assistant
                                  {msg.botConfidence !== undefined && (
                                    <span className={cn(
                                      "ml-2 px-2 py-0.5 rounded-full text-xs",
                                      msg.botConfidence >= 0.7 ? "bg-green-100 text-green-700" :
                                      msg.botConfidence >= 0.5 ? "bg-yellow-100 text-yellow-700" :
                                      "bg-red-100 text-red-700"
                                    )}>
                                      {(msg.botConfidence * 100).toFixed(0)}% confidence
                                    </span>
                                  )}
                                  {msg.botContextUsed && (
                                    <details className="mt-1 text-xs">
                                      <summary className="cursor-pointer text-gray-500 hover:text-gray-700">
                                        🔍 View context used
                                      </summary>
                                      <div className="mt-1 p-2 bg-gray-50 rounded text-xs text-gray-600 space-y-1">
                                        {msg.botContextUsed.ordersCount !== undefined && msg.botContextUsed.ordersCount > 0 && (
                                          <div>📦 Orders: {msg.botContextUsed.ordersCount}</div>
                                        )}
                                        {msg.botContextUsed.productsCount !== undefined && msg.botContextUsed.productsCount > 0 && (
                                          <div>🛍️ Products: {msg.botContextUsed.productsCount}</div>
                                        )}
                                        {msg.botContextUsed.hasPolicies && (
                                          <div>📋 Policies: Yes</div>
                                        )}
                                        {msg.botContextUsed.usesRealData && (
                                          <div className="text-green-600">✅ Using real data</div>
                                        )}
                                      </div>
                                    </details>
                                  )}
                                </div>
                              )}
                              {msg.fileUrl && msg.fileType && (
                                <div className="mb-2">
                                  {msg.fileType === "image" ? (
                                    <img
                                      src={msg.fileUrl}
                                      alt="Shared image"
                                      className="rounded-lg max-w-full max-h-48 cursor-pointer hover:opacity-90"
                                      onClick={() => window.open(msg.fileUrl, "_blank")}
                                    />
                                  ) : (
                                    <a
                                      href={msg.fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center gap-2 p-3 bg-gray-100 rounded-lg hover:bg-gray-200"
                                    >
                                      <FileText className="h-5 w-5" />
                                      <span className="text-sm">PDF Document</span>
                                    </a>
                                  )}
                                </div>
                              )}

                              {msg.text && (
                                <p className={cn(
                                  "whitespace-pre-wrap break-words",
                                  isAdmin ? "text-white" : "text-gray-900"
                                )}>
                                  {msg.text}
                                </p>
                              )}

                              <div className={cn(
                                "flex items-center gap-1 mt-1 text-xs",
                                isAdmin ? "justify-end text-blue-100" : "justify-start text-gray-500"
                              )}>
                                <span>{formatTime(timestamp)}</span>
                                {isAdmin && (
                                  <span className="ml-1">
                                    {msg.seen ? (
                                      <CheckCheck className="h-3 w-3" />
                                    ) : (
                                      <Check className="h-3 w-3" />
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </ScrollArea>

                {/* Input */}
                <div className="p-4 bg-white border-t flex-shrink-0">
                  {selectedFile && (
                    <div className="mb-2 flex items-center justify-between p-2 bg-blue-50 rounded-lg">
                      <div className="flex items-center gap-2">
                        {selectedFile.type.startsWith("image/") ? (
                          <ImageIcon className="h-4 w-4 text-blue-600" />
                        ) : (
                          <FileText className="h-4 w-4 text-blue-600" />
                        )}
                        <span className="text-sm text-blue-900 truncate">
                          {selectedFile.name}
                        </span>
                      </div>
                      <button
                        onClick={() => setSelectedFile(null)}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSend} className="flex gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-full shrink-0"
                    >
                      <Paperclip className="h-4 w-4" />
                    </Button>
                    <Input
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Type a message..."
                      className="rounded-full bg-gray-100 border-transparent focus:border-blue-500"
                      disabled={isSending || isUploading}
                    />
                    <Button
                      type="submit"
                      size="icon"
                      disabled={(!message.trim() && !selectedFile) || isSending || isUploading}
                      className="rounded-full shrink-0 bg-blue-600 hover:bg-blue-700"
                    >
                      {isSending || isUploading ? (
                        <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </form>
                </div>
              </CardContent>
            </>
          ) : (
            <CardContent className="flex-1 flex items-center justify-center">
              <div className="text-center text-gray-500">
                <MessageCircle className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                <p>Select a chat to start conversation</p>
              </div>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}

