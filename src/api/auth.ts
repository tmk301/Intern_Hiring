import { apiRequest } from "@/api/client";

export type AuthEmailResponse = {
  sent: boolean;
  verificationType: "signup" | "magiclink" | "recovery";
};

export const authApi = {
  registerWithOtpEmail: (payload: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    language?: string;
  }) =>
    apiRequest<AuthEmailResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resendSignupOtp: (payload: { email: string; language?: string }) =>
    apiRequest<AuthEmailResponse>("/api/auth/register/resend", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  requestPasswordRecovery: (payload: {
    email: string;
    redirectTo?: string;
    language?: string;
  }) =>
    apiRequest<AuthEmailResponse>("/api/auth/password-recovery", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
