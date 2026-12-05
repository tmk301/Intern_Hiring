import { apiRequest, authHeaders } from "@/api/client";

export type CategoryKey =
  | "CITIES"
  | "WORK_MODES"
  | "JOB_TYPES"
  | "DISTRICTS"
  | "WARDS"
  | "COMPANIES"
  | "CURRENCIES";

export type CategoryOption = {
  id: string | number;
  categoryKey: CategoryKey;
  value: string;
  label: string;
  sortOrder: number;
  active: boolean;
};

export type RecruiterFormField = {
  id: string | number;
  name: string;
  label: string;
  validationRegex?: string;
  placeholder?: string;
  required: boolean;
  sortOrder: number;
  active: boolean;
};

export const configApi = {
  listCategoryOptions: (key: CategoryKey, includeInactive = false) =>
    apiRequest<CategoryOption[]>(`/api/categories/${key}`, { params: { includeInactive } }),

  createCategoryOption: (token: string, data: Omit<CategoryOption, "id">) =>
    apiRequest<CategoryOption>("/api/categories", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),

  updateCategoryOption: (token: string, id: string | number, data: Omit<CategoryOption, "id">) =>
    apiRequest<CategoryOption>(`/api/categories/${encodeURIComponent(String(id))}`, {
      method: "PUT",
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),

  deleteCategoryOption: (token: string, id: string | number) =>
    apiRequest<void>(`/api/categories/${encodeURIComponent(String(id))}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),

  listRecruiterFormFields: (includeInactive = false) =>
    apiRequest<RecruiterFormField[]>("/api/recruiter/form-fields", { params: { includeInactive } }),

  createRecruiterFormField: (token: string, data: Omit<RecruiterFormField, "id">) =>
    apiRequest<RecruiterFormField>("/api/recruiter/form-fields", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),

  updateRecruiterFormField: (token: string, id: string | number, data: Omit<RecruiterFormField, "id">) =>
    apiRequest<RecruiterFormField>(`/api/recruiter/form-fields/${encodeURIComponent(String(id))}`, {
      method: "PUT",
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),

  deleteRecruiterFormField: (token: string, id: string | number) =>
    apiRequest<void>(`/api/recruiter/form-fields/${encodeURIComponent(String(id))}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),
};
