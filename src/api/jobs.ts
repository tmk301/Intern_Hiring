import { apiRequest, authHeaders } from "@/api/client";

export type PublicJobPost = {
  id: string | number;
  title: string;
  company: string | null;
  employerName: string | null;
  employerEmail: string | null;
  location: string | null;
  type: string | null;
  salary: string | null;
  currency: string | null;
  mode: string | null;
  experience: string | null;
  applicationDeadline: string | null;
  description: string | null;
  status: string;
  hidden: boolean;
  latitude?: number | null;
  longitude?: number | null;
  recruiterId: string | number | null;
  viewCount: number;
  favoriteCount: number;
  createdAt: string;
  updatedAt: string | null;
  deletedAt: string | null;
};

export type CandidateApplication = {
  id: string | number;
  jobId: string | number;
  jobTitle: string;
  company?: string | null;
  location?: string | null;
  salary?: string | null;
  currency?: string | null;
  mode?: string | null;
  jobType?: string | null;
  experience?: string | null;
  applicantId: string | number;
  applicantName: string;
  applicantEmail: string;
  appliedCvUrl: string;
  status: "PENDING" | "REVIEWED" | "ACCEPTED" | "REJECTED";
  appliedAt: string;
};

export const jobApi = {
  listJobs: (page = 0, size = 100) =>
    apiRequest<PublicJobPost[]>("/api/jobs", {
      method: "GET",
      params: { page, size },
    }),

  listFeaturedJobs: (page = 0, size = 100) =>
    apiRequest<PublicJobPost[]>("/api/jobs/featured", {
      method: "GET",
      params: { page, size },
    }),

  getJobDetail: (id: string | number) =>
    apiRequest<PublicJobPost>(`/api/jobs/${encodeURIComponent(String(id))}`, {
      method: "GET",
    }),

  getManagedJobDetail: (token: string, id: string | number) =>
    apiRequest<PublicJobPost>(`/api/jobs/${encodeURIComponent(String(id))}/management`, {
      method: "GET",
      headers: authHeaders(token),
    }),

  updateJobCoordinates: (token: string, jobId: string | number, lat: number, lng: number) =>
    apiRequest<PublicJobPost>(`/api/jobs/${encodeURIComponent(String(jobId))}/coordinates`, {
      method: "PUT",
      headers: authHeaders(token),
      body: JSON.stringify({ latitude: lat, longitude: lng }),
    }),
};

export const candidateApi = {
  applyJob: (token: string, jobId: string | number, cvId: string) =>
    apiRequest<void>(`/api/candidates/jobs/${encodeURIComponent(String(jobId))}/apply`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ cvId }),
    }),

  listApplications: (token: string, status?: CandidateApplication["status"]) =>
    apiRequest<CandidateApplication[]>("/api/candidates/applications", {
      headers: authHeaders(token),
      params: { status },
    }),

  listFavoriteJobs: (token: string) =>
    apiRequest<PublicJobPost[]>("/api/candidates/favorites", {
      headers: authHeaders(token),
    }),

  addFavoriteJob: (token: string, jobId: string | number) =>
    apiRequest<PublicJobPost>(`/api/candidates/jobs/${encodeURIComponent(String(jobId))}/favorite`, {
      method: "POST",
      headers: authHeaders(token),
    }),

  removeFavoriteJob: (token: string, jobId: string | number) =>
    apiRequest<PublicJobPost>(`/api/candidates/jobs/${encodeURIComponent(String(jobId))}/favorite`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),
};
