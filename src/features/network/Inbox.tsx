import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ConversationListPanel } from "./ConversationListPanel";
import { ConversationThread } from "./ConversationThread";
import { useNetwork } from "./hooks";
import { Notice } from "./NetworkLayout";

export function Inbox() {
  const { threadId } = useParams();
  const navigate = useNavigate();
  const { inbox } = useNetwork();
  const { t } = useTranslation();

  const activeInbox = useMemo(() => inbox.filter((c) => !c.archived), [inbox]);
  const pinnedCount = useMemo(
    () => activeInbox.filter((c) => c.pinned).length,
    [activeInbox],
  );

  const selected =
    inbox.find((c) => c.id === Number(threadId)) ||
    (!threadId ? activeInbox[0] || inbox[0] : undefined);

  return (
    <div className="grid items-start gap-5 md:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="flex max-h-96 flex-col overflow-hidden rounded-xl border border-border bg-white shadow-sm md:h-[68vh] md:max-h-[68vh]">
        <div className="border-b border-border/60 px-4 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t("network.messages")}
          </h2>
        </div>
        <ConversationListPanel
          selectedId={selected?.id}
          onSelectConversation={(c) => navigate(`/messages/${c.id}`)}
          onDeletedConversation={(deletedId) => {
            if (selected?.id === deletedId) {
              navigate("/messages", { replace: true });
            }
          }}
        />
      </aside>

      {selected ? (
        <ConversationThread
          key={selected.id}
          conversation={selected}
          pinnedCount={pinnedCount}
          onDeleted={() => navigate("/messages", { replace: true })}
        />
      ) : (
        <Notice empty={!threadId} />
      )}
    </div>
  );
}
