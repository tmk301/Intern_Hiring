import { Routes, Route, Navigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { RoleRoute } from "@/components/auth/RoleRoute";
import { NetworkLayout } from "./NetworkLayout";
import { Feed } from "./Feed";
import { People } from "./People";
import { Inbox } from "./Inbox";
import { Moderation } from "./Moderation";

function LegacyMessageThreadRedirect() {
  const { threadId } = useParams();
  return <Navigate to={threadId ? `/messages/${threadId}` : "/messages"} replace />;
}

function LegacyMemberProfileRedirect() {
  const { memberId } = useParams();
  return <Navigate to={memberId ? `/users/${memberId}` : "/network"} replace />;
}

export function FeedPage() {
  const { t } = useTranslation();
  return (
    <NetworkLayout title={t("nav.home")} subtitle={t("network.feedSubtitle")}>
      <Feed />
    </NetworkLayout>
  );
}

export function MessagesPage() {
  const { t } = useTranslation();
  return (
    <NetworkLayout title={t("nav.messages")} subtitle={t("network.messagesSubtitle")}>
      <Inbox />
    </NetworkLayout>
  );
}

export default function NetworkRoutes() {
  const { t } = useTranslation();

  return (
    <Routes>
      <Route
        index
        element={
          <NetworkLayout title={t("nav.network")} subtitle={t("network.networkSubtitle")}>
            <People />
          </NetworkLayout>
        }
      />
      <Route path="people" element={<Navigate to="/network" replace />} />
      <Route path="people/:memberId" element={<LegacyMemberProfileRedirect />} />
      <Route path="me" element={<Navigate to="/profile" replace />} />
      <Route path="messages" element={<Navigate to="/messages" replace />} />
      <Route path="messages/:threadId" element={<LegacyMessageThreadRedirect />} />
      <Route
        path="reports"
        element={
          <RoleRoute allowedRoles={["ADMIN", "MODERATOR"]}>
            <NetworkLayout title={t("network.reports")} subtitle={t("network.reportsSubtitle")}>
              <Moderation />
            </NetworkLayout>
          </RoleRoute>
        }
      />
    </Routes>
  );
}
