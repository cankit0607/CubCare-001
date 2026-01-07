import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Camera, Upload, X } from "lucide-react";
import { storage, db } from "@/lib/firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";

interface ProfilePhotoUploadProps {
  currentPhotoURL?: string;
  userName: string;
  userInitial: string;
}

export function ProfilePhotoUpload({
  currentPhotoURL,
  userName,
  userInitial,
}: ProfilePhotoUploadProps) {
  const { user: authUser } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(currentPhotoURL || null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid File",
        description: "Please select an image file (JPG or PNG).",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (2MB = 2 * 1024 * 1024 bytes)
    const maxSize = 2 * 1024 * 1024;
    if (file.size > maxSize) {
      toast({
        title: "File Too Large",
        description: "Image must be less than 2MB.",
        variant: "destructive",
      });
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async () => {
    const file = fileInputRef.current?.files?.[0];
    if (!file || !authUser?.uid || !storage || !db) {
      toast({
        title: "Upload Error",
        description: "Please select a file and ensure you are logged in.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);

    try {
      // Upload to Firebase Storage - use avatars path to match storage rules
      const storageRef = ref(storage, `avatars/${authUser.uid}/avatar.jpg`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      // Update Firestore
      const userDocRef = doc(db, "users", authUser.uid);
      await setDoc(
        userDocRef,
        {
          photoURL: downloadURL,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Update Firebase Auth profile
      const { auth } = await import("@/lib/firebase");
      if (auth?.currentUser) {
        await updateProfile(auth.currentUser, {
          photoURL: downloadURL,
        });
      }

      // Invalidate queries to refresh UI immediately
      await queryClient.invalidateQueries({ queryKey: [api.user.get.path] });

      toast({
        title: "Photo Updated",
        description: "Your profile photo has been updated successfully.",
      });

      setPreview(downloadURL);
    } catch (error: any) {
      // Profile photo upload error - handled by toast
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload photo. Please try again.",
        variant: "destructive",
      });
      // Reset preview on error
      setPreview(currentPhotoURL || null);
    } finally {
      setIsUploading(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemove = async () => {
    if (!authUser?.uid || !db) return;

    setIsUploading(true);

    try {
      // Remove from Firestore
      const userDocRef = doc(db, "users", authUser.uid);
      await setDoc(
        userDocRef,
        {
          photoURL: null,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Update Firebase Auth profile
      const { auth } = await import("@/lib/firebase");
      if (auth?.currentUser) {
        await updateProfile(auth.currentUser, {
          photoURL: null,
        });
      }

      queryClient.invalidateQueries({ queryKey: [api.user.get.path] });

      toast({
        title: "Photo Removed",
        description: "Your profile photo has been removed.",
      });

      setPreview(null);
    } catch (error: any) {
      // Profile photo removal error - handled by toast
      toast({
        title: "Removal Failed",
        description: error.message || "Failed to remove photo. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="relative">
        <Avatar className="h-24 w-24 border-4 border-white shadow-lg">
          <AvatarImage src={preview || undefined} />
          <AvatarFallback className="text-2xl font-bold bg-amber-50 text-slate-700">
            {userInitial}
          </AvatarFallback>
        </Avatar>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="absolute bottom-0 right-0 bg-primary text-primary-foreground p-2 rounded-full shadow-md hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Camera className="h-4 w-4" />
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png"
        onChange={handleFileSelect}
        className="hidden"
      />

      {preview && preview !== currentPhotoURL && (
        <div className="flex gap-2">
          <Button
            onClick={handleUpload}
            disabled={isUploading}
            size="sm"
            className="rounded-lg"
          >
            {isUploading ? (
              "Uploading..."
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Upload
              </>
            )}
          </Button>
          <Button
            onClick={() => {
              setPreview(currentPhotoURL || null);
              if (fileInputRef.current) {
                fileInputRef.current.value = "";
              }
            }}
            disabled={isUploading}
            variant="outline"
            size="sm"
            className="rounded-lg"
          >
            <X className="mr-2 h-4 w-4" />
            Cancel
          </Button>
        </div>
      )}

      {currentPhotoURL && (
        <Button
          onClick={handleRemove}
          disabled={isUploading}
          variant="outline"
          size="sm"
          className="rounded-lg text-red-600 border-red-200 hover:bg-red-50"
        >
          Remove Photo
        </Button>
      )}
    </div>
  );
}

