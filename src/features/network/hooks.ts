import { createContext, useContext } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { networkApi, type Conversation, type Person } from "@/api/network";
import { isApiError } from "@/api/client";

export interface NetworkState {
  id: number;
  api: ReturnType<typeof networkApi>;
  enabled: boolean;
  loading: boolean;
  failed: boolean;
  me?: Person;
  inbox: Conversation[];
  online: boolean;
}
export const NetworkContext = createContext<NetworkState | null>(null);
export function useNetwork() {
  const value = useContext(NetworkContext);
  if (!value) throw new Error("NetworkProvider is missing");
  return value;
}
export function useNetworkAction() {
  const { id } = useNetwork();
  const cache = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["network",id] }),
    onError: (error) => {
      const key = isApiError(error) && error.status === 403 ? "denied" :
        isApiError(error) && error.status === 404 ? "unavailable" : "error";
      toast.error(t(`network.${key}`));
    },
  });
}
export function useNetworkPages<T extends {id: number}>(
  key: readonly unknown[], fetchPage: (before?: number) => Promise<T[]>, enabled = true,
) {
  const { id } = useNetwork();
  return useInfiniteQuery({
    queryKey: ["network",id,...key], enabled,
    queryFn: ({pageParam}) => fetchPage(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.length === 25 ? last[last.length-1].id : undefined,
    refetchOnWindowFocus: true,
  });
}
