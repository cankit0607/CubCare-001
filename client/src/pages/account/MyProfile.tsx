import { useEffect, useState, useMemo, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertUserSchema } from "@shared/schema";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Edit, X, Check } from "lucide-react";
import { useUserProfile, useUpdateProfile } from "@/hooks/use-cubcare";
import { useAuth } from "@/hooks/use-auth";
import { ProfilePhotoUpload } from "@/components/profile/ProfilePhotoUpload";

const profileFormSchema = insertUserSchema.pick({
  name: true,
  gender: true,
  address: true,
  mobile: true,
  email: true,
}).partial();

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export default function MyProfile() {
  const { user: authUser } = useAuth();
  const { data: profile } = useUserProfile();
  const { mutate: updateProfile, isPending: isUpdating } = useUpdateProfile();
  const [isEditing, setIsEditing] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: "",
      address: "",
      mobile: "",
      email: "",
      gender: undefined,
    },
  });

  const defaultValues = useMemo(() => {
    if (profile) {
      return {
        name: profile.name || "",
        address: profile.address || "",
        mobile: profile.mobile || "",
        email: profile.email || authUser?.email || "",
        gender: profile.gender || undefined,
      };
    }
    if (authUser) {
      return {
        email: authUser.email || "",
        name: "",
        address: "",
        mobile: "",
        gender: undefined,
      };
    }
    return {
      name: "",
      address: "",
      mobile: "",
      email: "",
      gender: undefined,
    };
  }, [profile?.name, profile?.address, profile?.mobile, profile?.email, profile?.gender, authUser?.email]);

  useEffect(() => {
    if (!authUser) return;
    form.reset(defaultValues);
  }, [defaultValues, authUser, form]);

  const onSubmit = useCallback((data: ProfileFormValues) => {
    setIsEditing(false);
    updateProfile(data, {
      onSuccess: () => {
        setIsEditing(false);
      },
    });
  }, [updateProfile]);

  const handleCancelEdit = useCallback(() => {
    setIsEditing(false);
    form.reset(defaultValues);
  }, [form, defaultValues]);

  const { userName, userInitial } = useMemo(() => {
    const name = profile?.name || authUser?.email?.split("@")[0] || "User";
    const initial = name.charAt(0).toUpperCase();
    return { userName: name, userInitial: initial };
  }, [profile?.name, authUser?.email]);

  return (
    <Card className="rounded-2xl border-0 shadow-md bg-white">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-2xl font-bold text-gray-900">My Profile</CardTitle>
            <CardDescription className="mt-1">View and edit your personal details.</CardDescription>
          </div>
          {!isEditing && (
            <Button variant="outline" size="icon" className="rounded-xl" onClick={() => setIsEditing(true)}>
              <Edit className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {/* Profile Photo Upload */}
        <div className="mb-6 pb-6 border-b border-gray-200">
          <ProfilePhotoUpload
            currentPhotoURL={authUser?.avatarUrl || authUser?.photoURL || profile?.photoURL || undefined}
            userName={userName}
            userInitial={userInitial}
          />
        </div>

        {isEditing ? (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter your name" {...field} value={field.value || ""} className="rounded-xl" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="Enter email" {...field} value={field.value || ""} disabled className="rounded-xl bg-gray-50" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gender</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || undefined}>
                        <FormControl>
                          <SelectTrigger className="rounded-xl">
                            <SelectValue placeholder="Select gender" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="mobile"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mobile Number</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter mobile number" {...field} value={field.value || ""} className="rounded-xl" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Enter your address" {...field} value={field.value || ""} className="rounded-xl min-h-[100px]" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-3 pt-4">
                <Button type="submit" className="rounded-xl px-6" disabled={isUpdating}>
                  <Check className="mr-2 h-4 w-4" />
                  {isUpdating ? "Saving..." : "Save Changes"}
                </Button>
                <Button type="button" variant="outline" className="rounded-xl px-6" onClick={handleCancelEdit} disabled={isUpdating}>
                  <X className="mr-2 h-4 w-4" />
                  Cancel
                </Button>
              </div>
            </form>
          </Form>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-sm font-medium text-gray-500 mb-1 block">Full Name</label>
                <p className="text-gray-900 font-medium">{profile?.name || "Not set"}</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-500 mb-1 block">Email</label>
                <p className="text-gray-900 font-medium">{authUser?.email || profile?.email || "Not set"}</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-500 mb-1 block">Gender</label>
                <p className="text-gray-900 font-medium capitalize">{profile?.gender || "Not set"}</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-500 mb-1 block">Mobile Number</label>
                <p className="text-gray-900 font-medium">{profile?.mobile || "Not set"}</p>
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium text-gray-500 mb-1 block">Address</label>
                <p className="text-gray-900 font-medium">{profile?.address || "Not set"}</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

