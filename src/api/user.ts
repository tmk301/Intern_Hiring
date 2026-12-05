import { apiRequest, authHeaders } from "@/api/client";

export type CvItem = {
  id: string;
  name: string;
  url: string;
  uploadedAt: number;
  isDefault?: boolean;
};

export type ApiUser = {
  id: string | number;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status?: string;
  restricted?: boolean;
  isRestricted?: boolean;
  isMember?: boolean;
  member?: boolean;
  memberExpireAt?: string;
  avatarUrl?: string;
  phoneNumber?: string;
  gender?: string;
  dob?: string;
  cvList?: CvItem[];
  themeColor?: string;
  emailNotificationsEnabled?: boolean;
};

export type UpdateProfilePayload = {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  avatarUrl?: string;
  gender?: string;
  dob?: string | null;
  themeColor?: string;
  cvList?: CvItem[];
  emailNotificationsEnabled?: boolean;
};

export const authApi = {
  getMe: (token: string) =>
    apiRequest<ApiUser>("/api/auth/me", {
      headers: authHeaders(token),
    }),
};

export const userApi = {
  updateProfile: (token: string, data: UpdateProfilePayload) =>
    apiRequest<ApiUser>("/api/users/me", {
      method: "PUT",
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),
};

export const isUserMember = (user?: ApiUser | null): boolean => {
  if (!user) return false;
  if (user.memberExpireAt) {
    const expiry = Date.parse(user.memberExpireAt);
    if (Number.isFinite(expiry)) return expiry > Date.now();
  }
  return Boolean(user.isMember || user.member);
};
