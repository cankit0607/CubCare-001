import { useState, useEffect, useRef } from "react";
import { MessageCircle, X, Send, Paperclip, Image as ImageIcon, FileText, Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { db, storage } from "@/lib/firebase";
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  onSnapshot, 
  serverTimestamp,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  Timestamp
} from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { useToast } from "@/hooks/use-toast";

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
}

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const { user, isAuthenticated } = useAuth();
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [chatId, setChatId] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showFileMenu, setShowFileMenu] = useState(false);

  // Initialize chat when opened and user is authenticated
  useEffect(() => {
    if (!isAuthenticated || !user?.uid || !db || !isOpen) {
      setIsLoading(false);
      return;
    }

    const initializeChat = async () => {
      if (chatId) return; // Already initialized

      setIsInitializing(true);
      try {
        if (!db) throw new Error("Database not available");
        const chatDocRef = doc(db, "supportChats", user.uid);
        const chatDoc = await getDoc(chatDocRef);

        if (chatDoc.exists()) {
          const chatData = chatDoc.data();
          // Reopen chat if it was closed (auto-reopen on user activity)
          if (chatData.status === "closed") {
            await updateDoc(chatDocRef, {
              status: "open",
              updatedAt: serverTimestamp(),
            });
          }
          setChatId(user.uid);
        } else {
          // Create new chat
          await setDoc(chatDocRef, {
            userId: user.uid,
            userEmail: user.email || "",
            userName: user.displayName || user.email || "User",
            lastMessage: "",
            updatedAt: serverTimestamp(),
            status: "open",
            createdAt: serverTimestamp(),
            unreadCount: 0,
          });
          setChatId(user.uid);
        }
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to initialize chat. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsInitializing(false);
        setIsLoading(false);
      }
    };

    initializeChat();
  }, [isAuthenticated, user?.uid, isOpen, chatId, toast]);

  // Real-time listener for messages
  useEffect(() => {
    if (!chatId || !db || !isOpen) {
      return;
    }

    try {
      const messagesRef = collection(db, "supportChats", chatId, "messages");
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
          setIsLoading(false);

          // Mark messages as seen if user is viewing
          const unseenUserMessages = msgs.filter(
            msg => msg.senderRole === "user" && msg.senderId === user?.uid && !msg.seen
          );
          if (unseenUserMessages.length > 0 && isOpen && db) {
            const dbInstance = db; // Capture for TypeScript
            unseenUserMessages.forEach(msg => {
              const msgRef = doc(dbInstance, "supportChats", chatId, "messages", msg.id);
              updateDoc(msgRef, { seen: true }).catch(() => {
                // Error marking message as seen (non-critical)
              });
            });
          }

          // Update last message in chat document (non-blocking)
          if (msgs.length > 0 && db) {
            const lastMsg = msgs[msgs.length - 1];
            const chatDocRef = doc(db, "supportChats", chatId);
            updateDoc(chatDocRef, {
              lastMessage: lastMsg.text || "[File]",
              updatedAt: serverTimestamp(),
            }).catch((err) => {
              // Error updating chat last message (non-critical)
            });
          }
        },
        (error: any) => {
          // Firebase listener error - handled by toast
          setIsLoading(false);
          if (error.code === "permission-denied") {
            toast({
              title: "Permission Error",
              description: "Unable to load messages. Please check your permissions.",
              variant: "destructive",
            });
          }
        }
      );

    return () => unsubscribe();
    } catch (error) {
      // Firebase query error - handled by toast
      setIsLoading(false);
    }
  }, [chatId, isOpen, db, toast, user?.uid]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileType = file.type.startsWith("image/") ? "image" : "pdf";
    const maxSize = fileType === "image" ? 5 * 1024 * 1024 : 10 * 1024 * 1024; // 5MB for images, 10MB for PDFs

    if (file.size > maxSize) {
      toast({
        title: "File Too Large",
        description: `${fileType === "image" ? "Images" : "PDFs"} must be less than ${maxSize / 1024 / 1024}MB`,
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    setShowFileMenu(false);
  };

  const uploadFile = async (file: File): Promise<string> => {
    if (!chatId || !storage) {
      throw new Error("Chat not initialized or storage not available");
    }

    const fileType = file.type.startsWith("image/") ? "image" : "pdf";
    const fileName = `${Date.now()}_${file.name}`;
    const storageRef = ref(storage, `supportChats/${chatId}/${fileName}`);

    return new Promise((resolve, reject) => {
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploadProgress(progress);
        },
        (error) => {
          console.error("Upload error:", error);
          reject(error);
        },
        async () => {
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            resolve(downloadURL);
          } catch (error) {
            reject(error);
          }
        }
      );
    });
  };

  const handleSend = async (e: React.FormEvent, file?: File) => {
    e.preventDefault();
    
    const messageText = message.trim();
    const fileToSend = file || selectedFile;

    // Validate: must have text or file
    if (!messageText && !fileToSend) {
      return;
    }

    // Check if user is authenticated
    if (!isAuthenticated || !user?.uid) {
      toast({
        title: "Login Required",
        description: "Please login to send messages.",
        variant: "destructive",
      });
      return;
    }

    // Ensure chat is initialized
    if (!chatId) {
      try {
        if (!db) throw new Error("Database not available");
        const chatDocRef = doc(db, "supportChats", user.uid);
        const chatDoc = await getDoc(chatDocRef);

        if (!chatDoc.exists()) {
          await setDoc(chatDocRef, {
            userId: user.uid,
            userEmail: user.email || "",
            userName: user.displayName || user.email || "User",
            lastMessage: messageText || "[File]",
            updatedAt: serverTimestamp(),
            status: "open",
            createdAt: serverTimestamp(),
            unreadCount: 0,
          });
        } else {
          // Reopen chat if it was closed (auto-reopen on user message)
          const chatData = chatDoc.data();
          if (chatData.status === "closed") {
            await updateDoc(chatDocRef, {
              status: "open",
              updatedAt: serverTimestamp(),
            });
          }
        }
        setChatId(user.uid);
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to initialize chat. Please try again.",
          variant: "destructive",
        });
        return;
      }
    } else {
      // If chat exists but is closed, reopen it
      try {
        if (!db) throw new Error("Database not available");
        const chatDocRef = doc(db, "supportChats", chatId);
        const chatDoc = await getDoc(chatDocRef);
        if (chatDoc.exists()) {
          const chatData = chatDoc.data();
          if (chatData.status === "closed") {
            await updateDoc(chatDocRef, {
              status: "open",
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (error) {
        // Non-critical, continue sending message
        // Could not check/reopen chat status (non-critical)
      }
    }

    // Clear inputs immediately for better UX
    const textToSend = messageText;
    const fileToUpload = fileToSend;
    setMessage("");
    setSelectedFile(null);
    setIsSending(true);

    try {
      if (!db || !chatId) {
        throw new Error("Chat not initialized");
      }

      let fileUrl: string | undefined;
      let fileType: "image" | "pdf" | undefined;

      // Upload file if present
      if (fileToUpload && storage) {
        setIsUploading(true);
        setUploadProgress(0);
        try {
          fileUrl = await uploadFile(fileToUpload);
          fileType = fileToUpload.type.startsWith("image/") ? "image" : "pdf";
        } catch (uploadError: any) {
          // File upload error - handled by toast
          toast({
            title: "Upload Failed",
            description: "Failed to upload file. Please try again.",
            variant: "destructive",
          });
          setMessage(textToSend);
          setSelectedFile(fileToUpload);
          setIsSending(false);
          setIsUploading(false);
          return;
        }
        setIsUploading(false);
        setUploadProgress(0);
      }

      const messagesRef = collection(db, "supportChats", chatId, "messages");
      
      // Save message with correct schema
      await addDoc(messagesRef, {
        text: textToSend || undefined,
        fileUrl: fileUrl || undefined,
        fileType: fileType || undefined,
        senderId: user.uid,
        senderRole: "user",
        createdAt: serverTimestamp(),
        seen: false,
      });

      // Update chat status to open (auto-reopen if closed) and increment unread for admin
      const chatDocRef = doc(db, "supportChats", chatId);
      const chatDoc = await getDoc(chatDocRef);
      const currentUnread = chatDoc.exists() ? (chatDoc.data()?.unreadCount || 0) : 0;
      
      await updateDoc(chatDocRef, {
        status: "open", // Always reopen on user message
        lastMessage: textToSend || "[File]",
        updatedAt: serverTimestamp(),
        unreadCount: currentUnread + 1,
      });

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error: any) {
      // Error sending message - handled by toast
      toast({
        title: "Error",
        description: error.message || "Failed to send message. Please try again.",
        variant: "destructive",
      });
      // Restore inputs on error
      setMessage(textToSend);
      setSelectedFile(fileToUpload || null);
    } finally {
      setIsSending(false);
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const formatTime = (date: Date | Timestamp) => {
    const d = date instanceof Date ? date : date.toDate();
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
    return d.toLocaleDateString();
  };

  // Don't render if user is not authenticated
  if (!isAuthenticated) {
    return null;
  }

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-24 right-6 w-80 md:w-96 bg-white border border-gray-200 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col"
            style={{ height: '600px' }}
          >
            {/* Header */}
            <div className="bg-blue-600 p-4 flex justify-between items-center text-white">
              <div>
                <h3 className="font-bold text-white">Support Chat</h3>
                <p className="text-xs opacity-90">We typically reply in a few minutes</p>
              </div>
              <button 
                onClick={() => setIsOpen(false)} 
                className="hover:bg-white/20 p-1 rounded-full transition-colors"
                aria-label="Close chat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4 bg-gray-50">
              <div className="space-y-3" ref={scrollRef}>
                {isLoading || isInitializing ? (
                  <div className="text-center text-gray-500 text-sm py-8">
                    {isInitializing ? "Initializing chat..." : "Loading messages..."}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center text-gray-500 text-sm py-8">
                    <p className="mb-2">Hi there! 👋</p>
                    <p>Send us a message and we'll get back to you shortly!</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isUser = msg.senderRole === "user" || msg.senderId === user?.uid;
                    const isBot = msg.senderRole === "bot";
                    const timestamp = msg.createdAt instanceof Date 
                      ? msg.createdAt 
                      : (msg.createdAt as Timestamp).toDate();
                    
                    return (
                  <div
                    key={msg.id}
                    className={cn(
                          "flex items-end gap-2",
                          isUser ? "flex-row-reverse" : "flex-row"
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
                            isUser
                              ? "bg-blue-500 text-white rounded-tr-none" 
                              : isBot
                              ? "bg-gray-200 text-gray-900 rounded-tl-none border border-gray-300"
                              : "bg-white text-gray-900 rounded-tl-none border border-gray-200"
                          )}
                        >
                          {isBot && (
                            <div className="text-xs font-semibold text-gray-600 mb-1">
                              CubCare Assistant
                            </div>
                          )}
                          {/* File/Image */}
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

                          {/* Text */}
                          {msg.text && (
                            <p className={cn(
                              "whitespace-pre-wrap break-words",
                              isUser ? "text-white" : "text-gray-900"
                            )}>
                              {msg.text}
                            </p>
                          )}

                          {/* Timestamp and Status */}
                          <div className={cn(
                            "flex items-center gap-1 mt-1 text-xs",
                            isUser ? "justify-end text-blue-100" : "justify-start text-gray-500"
                          )}>
                            <span>{formatTime(timestamp)}</span>
                            {isUser && (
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

            {/* File Input (hidden) */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf"
              onChange={handleFileSelect}
              className="hidden"
            />

            {/* Selected File Preview */}
            {selectedFile && (
              <div className="px-4 py-2 bg-blue-50 border-t border-blue-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {selectedFile.type.startsWith("image/") ? (
                    <ImageIcon className="h-4 w-4 text-blue-600" />
                  ) : (
                    <FileText className="h-4 w-4 text-blue-600" />
                  )}
                  <span className="text-xs text-blue-900 truncate max-w-[200px]">
                    {selectedFile.name}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedFile(null)}
                  className="text-blue-600 hover:text-blue-800 text-xs"
                >
                  Remove
                </button>
              </div>
            )}

            {/* Upload Progress */}
            {isUploading && (
              <div className="px-4 py-2 bg-blue-50 border-t border-blue-100">
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-blue-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <span className="text-xs text-blue-900">{Math.round(uploadProgress)}%</span>
                </div>
              </div>
            )}

            {/* Input Form */}
            <form onSubmit={(e) => handleSend(e)} className="p-4 bg-white border-t border-gray-200">
              <div className="flex gap-2">
                {/* File Button */}
                <div className="relative">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="rounded-full shrink-0"
                    onClick={() => setShowFileMenu(!showFileMenu)}
                  >
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  {showFileMenu && (
                    <div className="absolute bottom-full right-0 mb-2 w-40 bg-white border border-gray-200 rounded-lg shadow-lg p-2 z-10">
                      <button
                        type="button"
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-50 rounded text-sm"
                        onClick={() => {
                          fileInputRef.current?.click();
                          setShowFileMenu(false);
                        }}
                      >
                        <ImageIcon className="h-4 w-4" />
                        <span>Image</span>
                      </button>
                      <button
                        type="button"
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-50 rounded text-sm"
                        onClick={() => {
                          fileInputRef.current?.click();
                          setShowFileMenu(false);
                        }}
                      >
                        <FileText className="h-4 w-4" />
                        <span>PDF</span>
                      </button>
                    </div>
                  )}
                </div>

                <Input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={!isAuthenticated ? "Please login to chat" : isInitializing ? "Initializing chat..." : "Type a message..."}
                  className="rounded-full bg-gray-100 border-transparent focus:border-blue-500 focus:bg-white disabled:opacity-50"
                  disabled={isSending || isUploading || !isAuthenticated || isInitializing}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if ((message.trim() || selectedFile) && !isSending && !isUploading && isAuthenticated) {
                        handleSend(e);
                      }
                    }
                  }}
                />
                <Button 
                  type="submit" 
                  size="icon" 
                  disabled={(!message.trim() && !selectedFile) || isSending || isUploading || !isAuthenticated || isInitializing || !chatId}
                  className="rounded-full shrink-0 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSending || isUploading ? (
                    <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                  <Send className="w-4 h-4" />
                  )}
                </Button>
              </div>
              {!isAuthenticated && (
                <p className="text-xs text-gray-500 mt-2 text-center">
                  Please login to chat
                </p>
              )}
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Button */}
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="fixed bottom-6 right-6 h-14 w-14 bg-blue-600 text-white rounded-full shadow-lg flex items-center justify-center z-50 hover:bg-blue-700 transition-colors"
        aria-label="Open support chat"
      >
        <MessageCircle className="w-7 h-7" />
        {messages.some(msg => !msg.seen && msg.senderRole === "admin") && (
          <span className="absolute -top-1 -right-1 h-5 w-5 bg-red-500 rounded-full flex items-center justify-center text-xs text-white">
            {messages.filter(msg => !msg.seen && msg.senderRole === "admin").length}
          </span>
        )}
      </motion.button>
    </>
  );
}
