import type { AuthenticityLevel, RecruiterDecisionStatus } from "@/api/microTask";
import { USER_ROLES } from "@/lib/roles";

export const normalizeRoleName = (role?: string | null) => role?.trim().toUpperCase() || "";

export const normalizeReviewStatus = (status?: string | null) => status?.trim().toUpperCase() || "PENDING";

export const getRoleBadgeClassName = (role?: string | null) => {
  switch (normalizeRoleName(role)) {
    case USER_ROLES.ADMIN:
      return "border-red-200 bg-red-50 text-red-700";
    case USER_ROLES.MODERATOR:
      return "border-purple-200 bg-purple-50 text-purple-700";
    case USER_ROLES.RECRUITER:
      return "border-blue-200 bg-blue-50 text-blue-700";
    case USER_ROLES.CANDIDATE:
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
};

export const getRoleBadgeDarkClassName = (role?: string | null) => {
  switch (normalizeRoleName(role)) {
    case USER_ROLES.ADMIN:
      return "border-red-200 bg-white text-red-700 shadow-sm";
    case USER_ROLES.MODERATOR:
      return "border-purple-200 bg-white text-purple-700 shadow-sm";
    case USER_ROLES.RECRUITER:
      return "border-blue-200 bg-white text-blue-700 shadow-sm";
    case USER_ROLES.CANDIDATE:
      return "border-emerald-200 bg-white text-emerald-700 shadow-sm";
    default:
      return "border-slate-200 bg-white text-slate-700 shadow-sm";
  }
};

export const getReviewStatusBadgeClassName = (status?: string | null) => {
  switch (normalizeReviewStatus(status)) {
    case "ACCEPTED":
    case "APPROVED":
      return "whitespace-nowrap border-emerald-200 bg-emerald-50 text-emerald-700";
    case "SHORTLISTED":
      return "whitespace-nowrap border-blue-200 bg-blue-50 text-[#0F3EA3]";
    case "BLIND_REVIEW":
      return "whitespace-nowrap border-[#2463EB]/30 bg-[#2463EB]/10 text-[#0F3EA3]";
    case "IN_PROGRESS":
    case "AWAITING_DEFENSE":
      return "whitespace-nowrap border-[#E7B008] bg-[#E7B008]/20 text-[#252D37]";
    case "OVERDUE":
      return "whitespace-nowrap border-red-300 bg-red-50 text-red-700";
    case "EXPIRED_NO_RESPONSE":
      return "whitespace-nowrap border-slate-300 bg-slate-100 text-slate-700";
    case "REJECTED":
      return "whitespace-nowrap border-red-200 bg-red-50 text-red-700";
    case "REVOKED":
      return "whitespace-nowrap border-[#E7B008] bg-[#E7B008]/20 text-[#252D37]";
    case "REVIEWED":
      return "whitespace-nowrap border-[#E7B008] bg-[#E7B008]/20 text-[#252D37]";
    case "PENDING":
      return "whitespace-nowrap border-[#E7B008] bg-[#E7B008]/20 text-amber-700";
    default:
      return "whitespace-nowrap border-slate-200 bg-slate-50 text-slate-700";
  }
};

export const getReviewStatusTranslationKey = (status?: string | null) => {
  switch (normalizeReviewStatus(status)) {
    case "ACCEPTED":
    case "APPROVED":
      return "APPROVED";
    case "SHORTLISTED":
      return "SHORTLISTED";
    case "BLIND_REVIEW":
      return "BLIND_REVIEW";
    case "IN_PROGRESS":
      return "IN_PROGRESS";
    case "AWAITING_DEFENSE":
      return "AWAITING_DEFENSE";
    case "OVERDUE":
      return "OVERDUE";
    case "EXPIRED_NO_RESPONSE":
      return "EXPIRED_NO_RESPONSE";
    case "REJECTED":
      return "REJECTED";
    case "REVOKED":
      return "REVOKED";
    case "REVIEWED":
    case "PENDING":
    default:
      return "PENDING";
  }
};

export const getAuthenticityBadgeClassName = (level?: AuthenticityLevel | null) => {
  switch (level) {
    case "HIGH":
      return "whitespace-nowrap border-emerald-200 bg-emerald-50 text-emerald-700";
    case "MEDIUM":
      return "whitespace-nowrap border-[#E7B008] bg-[#E7B008]/20 text-[#252D37]";
    case "LOW":
      return "whitespace-nowrap border-red-300 bg-red-50 text-red-700";
    default:
      return "whitespace-nowrap border-slate-200 bg-slate-50 text-slate-700";
  }
};

export const getSlaRateBadgeClassName = (onTimeRatePercent: number | null, postingBlocked: boolean) => {
  if (postingBlocked) {
    return "whitespace-nowrap border-red-300 bg-red-50 text-red-700";
  }
  if (onTimeRatePercent === null || onTimeRatePercent === undefined) {
    return "whitespace-nowrap border-slate-200 bg-slate-50 text-slate-700";
  }
  if (onTimeRatePercent >= 90) {
    return "whitespace-nowrap border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (onTimeRatePercent >= 70) {
    return "whitespace-nowrap border-[#E7B008] bg-[#E7B008]/20 text-[#252D37]";
  }
  return "whitespace-nowrap border-red-200 bg-red-50 text-red-700";
};

export const getAllowedRecruiterTransitions = (application: {
  status?: string | null;
  isBlind?: boolean;
}): RecruiterDecisionStatus[] => {
  const status = normalizeReviewStatus(application.status);
  switch (status) {
    case "BLIND_REVIEW":
      return ["SHORTLISTED", "REJECTED"];
    case "OVERDUE":
      return application.isBlind ? ["SHORTLISTED", "REJECTED"] : ["SHORTLISTED", "ACCEPTED", "REJECTED"];
    case "PENDING":
    case "REVIEWED":
      return ["SHORTLISTED", "ACCEPTED", "REJECTED"];
    case "SHORTLISTED":
      return ["ACCEPTED", "REJECTED"];
    default:
      return [];
  }
};
