import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";

type RuntimeHealthResponse = {
  status?: string;
  testMode?: boolean;
};

export function useTestMode(): boolean {
  const envFlag = import.meta.env.VITE_TEST_MODE === "true";

  const { data } = useQuery<RuntimeHealthResponse>({
    queryKey: ["runtime-health"],
    queryFn: () => apiRequest<RuntimeHealthResponse>("/api/health", { globalLoading: false }),
    staleTime: 60_000,
    retry: 0,
    enabled: !envFlag,
  });

  return envFlag || Boolean(data?.testMode);
}
