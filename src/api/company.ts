import { apiRequest } from "@/api/client";
import type { SlaMetrics } from "@/api/microTask";

export type CompanyProfile = {
  id: string | number;
  recruiterId: string | number;
  recruiterEmail?: string | null;
  recruiterApplicationId?: string | number | null;
  logoUrl: string;
  coverUrl: string;
  companyFullName: string;
  companyDisplayName: string;
  taxCode: string;
  billingAddress: string;
  companySize: string;
  companyPhone: string;
  companyWebsite?: string | null;
  companyIntro?: string | null;
  addresses: string;
  galleryUrls?: string | null;
  mapUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
  slaMetrics?: SlaMetrics | null;
  partnerActive?: boolean | null;
};

export const companyApi = {
  listCompanies: () => apiRequest<CompanyProfile[]>("/api/companies"),

  getCompanyProfile: (id: string | number) =>
    apiRequest<CompanyProfile>(`/api/companies/${encodeURIComponent(String(id))}`),

  getCompanyProfileByRecruiter: (recruiterId: string | number) =>
    apiRequest<CompanyProfile>(`/api/companies/recruiter/${encodeURIComponent(String(recruiterId))}`),
};
