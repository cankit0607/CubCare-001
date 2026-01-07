import { useMemo } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useUserProfile } from "@/hooks/use-cubcare";
import { ProfilePhotoUpload } from "./ProfilePhotoUpload";

interface ProfileCardProps {
  onLogout?: () => void;
  showEmail?: boolean;
}

export function ProfileCard({ onLogout, showEmail = false }: ProfileCardProps) {
  const { user: authUser, logout } = useAuth();
  const { data: profile } = useUserProfile();

  const handleLogout = async () => {
    if (onLogout) {
      onLogout();
    } else {
      await logout();
    }
  };

  // Memoize computed values - prioritize authUser (synced from Firestore)
  const { userName, userInitial, displayName, photoURL } = useMemo(() => {
    // Use authUser.name/avatarUrl first (synced from Firestore), then profile, then email
    const name = authUser?.name || profile?.name || authUser?.email?.split("@")[0] || "User";
    const initial = name.charAt(0).toUpperCase();
    const display = authUser?.name || profile?.name || name;
    // Avatar priority: authUser.avatarUrl/photoURL > profile.photoURL
    const photo = authUser?.avatarUrl || authUser?.photoURL || profile?.photoURL || undefined;
    return {
      userName: name,
      userInitial: initial,
      displayName: display,
      photoURL: photo,
    };
  }, [authUser?.name, authUser?.avatarUrl, authUser?.photoURL, authUser?.email, profile?.name, profile?.photoURL]);

  return (
    <Card className="rounded-xl border border-gray-200 shadow-sm overflow-hidden bg-white">
      {/* Dark/Navy Header Strip */}
      <div className="h-20 bg-slate-800 relative" />
      
      {/* Avatar overlapping header and body */}
      <div className="px-6 -mt-10 mb-4 flex flex-col items-center">
        <ProfilePhotoUpload
          currentPhotoURL={photoURL}
          userName={displayName}
          userInitial={userInitial}
        />
        
        {/* Welcome text and user name */}
        <div className="mt-3 text-center">
          <h2 className="text-base font-semibold text-gray-900 mb-1">Welcome!</h2>
          <p className="text-sm font-medium text-gray-700">{displayName}</p>
          {showEmail && authUser?.email && (
            <p className="text-xs text-gray-500 mt-1">{authUser.email}</p>
          )}
        </div>
      </div>

      {/* Sign Out Button */}
      <div className="px-6 pb-6">
        <Button
          variant="outline"
          className="w-full justify-start text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 hover:border-red-300 rounded-lg"
          onClick={handleLogout}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </Card>
  );
}
