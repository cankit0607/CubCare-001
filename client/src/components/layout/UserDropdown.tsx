import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useUserProfile } from "@/hooks/use-cubcare";
import { useMemo } from "react";
import { Shield } from "lucide-react";

export function UserDropdown() {
  const { user: authUser, isAdmin } = useAuth();
  const { data: profile } = useUserProfile();

  // Get user name and initial - prioritize auth context, fallback to profile
  const { userName, userInitial, photoURL, displayName } = useMemo(() => {
    // Use authUser data first (synced from Firestore), then profile, then email
    const name = authUser?.name || profile?.name || authUser?.email?.split("@")[0] || "User";
    const initial = name.charAt(0).toUpperCase();
    // Avatar priority: authUser.avatarUrl/photoURL > profile.photoURL
    const photo = authUser?.avatarUrl || authUser?.photoURL || profile?.photoURL || undefined;
    const display = authUser?.name || profile?.name || name;
    return {
      userName: name,
      userInitial: initial,
      photoURL: photo,
      displayName: display,
    };
  }, [authUser?.name, authUser?.avatarUrl, authUser?.photoURL, authUser?.email, profile?.name, profile?.photoURL]);

  // Route based on role: admin -> /admin, user -> /account
  const profileLink = isAdmin ? "/admin/dashboard" : "/account";

  return (
    <Link href={profileLink} className="flex items-center gap-3 select-none cursor-pointer hover:opacity-80 transition-opacity touch-manipulation">
      <div className="w-9 h-9 rounded-full bg-neutral-900 text-white flex items-center justify-center text-sm font-semibold cursor-pointer">
        {photoURL ? (
          <img
            src={photoURL}
            alt={displayName}
            className="h-full w-full rounded-full object-cover"
          />
        ) : (
          userInitial
        )}
      </div>

      <div className="flex flex-col leading-tight cursor-pointer">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-900 cursor-pointer">
            {displayName || "User"}
          </span>
          {isAdmin && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-600 text-white text-xs font-bold rounded-full pointer-events-none">
              <Shield className="h-3 w-3" />
              ADMIN
            </span>
          )}
        </div>
        <span className="text-xs text-gray-500 cursor-pointer">
          {authUser?.email}
        </span>
      </div>
    </Link>
  );
}

