import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Archive,
  ArchiveRestore,
  Bell,
  BellOff,
  Mail,
  MailOpen,
  MoreHorizontal,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Conversation } from "@/api/network";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useNetwork, useNetworkAction } from "./hooks";
import { isConversationUnread, MAX_PINNED_CONVERSATIONS } from "./presenceUtils";

type ConversationMenuProps = {
  conversation: Conversation;
  pinnedCount: number;
  onDeleted?: (conversationId: number) => void;
  onArchived?: (conversationId: number, archived: boolean) => void;
  triggerClassName?: string;
};

export function ConversationMenu({
  conversation,
  pinnedCount,
  onDeleted,
  onArchived,
  triggerClassName,
}: ConversationMenuProps) {
  const { t } = useTranslation();
  const { api } = useNetwork();
  const action = useNetworkAction();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const unread = isConversationUnread(conversation);

  const handleTogglePin = () => {
    const nextPinned = !conversation.pinned;
    if (nextPinned && pinnedCount >= MAX_PINNED_CONVERSATIONS) {
      toast.error(t("network.chat.maxPinnedError"));
      return;
    }
    action.mutate(async () => {
      await api.pinConversation(conversation.id, nextPinned);
      toast.success(t(nextPinned ? "network.chat.pinnedSuccess" : "network.chat.unpinnedSuccess"));
    });
  };

  const handleToggleReadState = () => {
    const nextUnread = !unread;
    action.mutate(async () => {
      await api.setConversationReadState(conversation.id, nextUnread);
    });
  };

  const handleToggleMute = () => {
    const nextMuted = !conversation.muted;
    action.mutate(async () => {
      await api.muteConversation(conversation.id, nextMuted);
      toast.success(t(nextMuted ? "network.chat.mutedSuccess" : "network.chat.unmutedSuccess"));
    });
  };

  const handleToggleArchive = () => {
    const nextArchived = !conversation.archived;
    action.mutate(async () => {
      await api.archiveConversation(conversation.id, nextArchived);
      toast.success(
        t(nextArchived ? "network.chat.archivedSuccess" : "network.chat.unarchivedSuccess"),
      );
      onArchived?.(conversation.id, nextArchived);
    });
  };

  const handleDelete = () => {
    action.mutate(async () => {
      await api.deleteConversation(conversation.id);
      setDeleteOpen(false);
      toast.success(t("network.chat.deletedSuccess"));
      onDeleted?.(conversation.id);
    });
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("network.chat.actionsLabel")}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  triggerClassName,
                )}
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipPortal>
            <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
              {t("network.chat.actionsLabel")}
            </TooltipContent>
          </TooltipPortal>
        </Tooltip>

        <DropdownMenuContent
          align="end"
          sideOffset={6}
          className="z-[60] w-52 rounded-xl p-1 shadow-lg"
          onClick={(e) => e.stopPropagation()}
        >
          {!conversation.archived && (
            <DropdownMenuItem
              onSelect={handleTogglePin}
              className="group cursor-pointer gap-2 rounded-md"
            >
              {conversation.pinned ? (
                <PinOff
                  className="h-4 w-4 text-primary transition-colors group-hover:text-primary-foreground group-focus:text-primary-foreground group-data-[highlighted]:text-primary-foreground"
                  aria-hidden="true"
                />
              ) : (
                <Pin
                  className="h-4 w-4 text-primary transition-colors group-hover:text-primary-foreground group-focus:text-primary-foreground group-data-[highlighted]:text-primary-foreground"
                  aria-hidden="true"
                />
              )}
              <span>{t(conversation.pinned ? "network.chat.unpin" : "network.chat.pin")}</span>
            </DropdownMenuItem>
          )}

          <DropdownMenuItem
            onSelect={handleToggleReadState}
            className="group cursor-pointer gap-2 rounded-md"
          >
            {unread ? (
              <MailOpen
                className="h-4 w-4 text-primary transition-colors group-hover:text-primary-foreground group-focus:text-primary-foreground group-data-[highlighted]:text-primary-foreground"
                aria-hidden="true"
              />
            ) : (
              <Mail
                className="h-4 w-4 text-primary transition-colors group-hover:text-primary-foreground group-focus:text-primary-foreground group-data-[highlighted]:text-primary-foreground"
                aria-hidden="true"
              />
            )}
            <span>{t(unread ? "network.chat.markRead" : "network.chat.markUnread")}</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onSelect={handleToggleMute}
            className="group cursor-pointer gap-2 rounded-md"
          >
            {conversation.muted ? (
              <Bell
                className="h-4 w-4 text-primary transition-colors group-hover:text-primary-foreground group-focus:text-primary-foreground group-data-[highlighted]:text-primary-foreground"
                aria-hidden="true"
              />
            ) : (
              <BellOff
                className="h-4 w-4 text-primary transition-colors group-hover:text-primary-foreground group-focus:text-primary-foreground group-data-[highlighted]:text-primary-foreground"
                aria-hidden="true"
              />
            )}
            <span>{t(conversation.muted ? "network.chat.unmute" : "network.chat.mute")}</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onSelect={handleToggleArchive}
            className="group cursor-pointer gap-2 rounded-md"
          >
            {conversation.archived ? (
              <ArchiveRestore
                className="h-4 w-4 text-primary transition-colors group-hover:text-primary-foreground group-focus:text-primary-foreground group-data-[highlighted]:text-primary-foreground"
                aria-hidden="true"
              />
            ) : (
              <Archive
                className="h-4 w-4 text-primary transition-colors group-hover:text-primary-foreground group-focus:text-primary-foreground group-data-[highlighted]:text-primary-foreground"
                aria-hidden="true"
              />
            )}
            <span>
              {t(conversation.archived ? "network.chat.unarchive" : "network.chat.archive")}
            </span>
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            onSelect={() => setDeleteOpen(true)}
            className="cursor-pointer gap-2 rounded-md text-destructive hover:bg-destructive hover:text-destructive-foreground focus:bg-destructive focus:text-destructive-foreground data-[highlighted]:bg-destructive data-[highlighted]:text-destructive-foreground"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{t("network.chat.deleteChat")}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="z-[70] rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("network.chat.confirmDeleteChatTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("network.chat.confirmDeleteChatDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={action.isPending}>
              {t("network.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={action.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive-dark"
              onClick={handleDelete}
            >
              {t("network.chat.deleteChat")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
