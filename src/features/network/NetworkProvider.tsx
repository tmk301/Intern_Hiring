import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Client } from "@stomp/stompjs";
import { useAuth } from "@/context/AuthContext";
import { API_BASE_URL } from "@/api/client";
import { networkApi } from "@/api/network";
import { NetworkContext } from "./hooks";

export function NetworkProvider({children}: {children: ReactNode}) {
  const { user, token } = useAuth();
  const id = Number(user?.id || 0);
  const api = useMemo(() => networkApi(token || ""),[token]);
  const cache = useQueryClient();
  const [online, setOnline] = useState(false);
  const access = useQuery({queryKey:["network",id,"access"], queryFn:api.access, enabled:!!id && !!token, staleTime:60000});
  const enabled = !!id && !!token && access.data?.enabled === true;
  const profile = useQuery({queryKey:["network",id,"me"], queryFn:api.me, enabled});
  const inbox = useQuery({
    queryKey:["network",id,"inbox"], queryFn:api.inbox, enabled,
    refetchOnWindowFocus:true, refetchInterval:enabled && !online ? 30000 : false,
  });

  useEffect(() => () => { cache.removeQueries({queryKey:["network",id]}); },[cache,id]);
  useEffect(() => {
    if (!enabled || !token) return;
    let active = true;
    const refreshAll = () => {
      if (!active) return;
      void cache.invalidateQueries({queryKey:["network",id,"inbox"]});
      void cache.invalidateQueries({queryKey:["network",id,"history"]});
    };
    const onInboxEvent = (frame: { body: string }) => {
      if (!active) return;
      void cache.invalidateQueries({queryKey:["network",id,"inbox"]});
      try {
        const payload = JSON.parse(frame.body) as { conversationId?: number };
        if (typeof payload.conversationId === "number") {
          void cache.invalidateQueries({queryKey:["network",id,"history",payload.conversationId]});
          return;
        }
      } catch {
        // Fallback to invalidating all loaded histories if payload is malformed.
      }
      void cache.invalidateQueries({queryKey:["network",id,"history"]});
    };
    const url = new URL(API_BASE_URL);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.pathname = url.pathname.replace(/\/$/,"") + "/ws/inbox";
    const client = new Client({
      brokerURL:url.toString(), connectHeaders:{Authorization:`Bearer ${token}`},
      reconnectDelay:3000, heartbeatIncoming:25000, heartbeatOutgoing:25000,
      onConnect: () => {
        if (!active) return;
        client.subscribe("/user/queue/inbox", onInboxEvent);
        setOnline(true);
        refreshAll();
      },
      onWebSocketClose: () => { if (active) setOnline(false); },
    });
    const visible = () => { if (document.visibilityState === "visible") refreshAll(); };
    document.addEventListener("visibilitychange",visible);
    window.addEventListener("online",refreshAll);
    client.activate();
    return () => {
      active=false;
      document.removeEventListener("visibilitychange",visible);
      window.removeEventListener("online",refreshAll);
      setOnline(false);
      void client.deactivate({force:true});
    };
  },[id,token,enabled,cache]);
  return <NetworkContext.Provider value={{id,api,enabled,loading:access.isLoading || profile.isLoading,
      failed:access.isError || profile.isError,me:profile.data,inbox:inbox.data || [],online}}>
    {children}
  </NetworkContext.Provider>;
}
