export type EmojiCategoryId = "smileys" | "gestures" | "work" | "symbols" | "lifestyle";

export interface EmojiCategory {
  id: EmojiCategoryId;
  emojis: readonly string[];
}

export const EMOJI_CATEGORIES: readonly EmojiCategory[] = [
  {
    id: "smileys",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣",
      "😊", "😇", "🙂", "😉", "😌", "😍", "🥰", "😘",
      "😋", "😎", "🥳", "🤩", "🤔", "🤨", "😐", "😶",
      "🙄", "😏", "😮", "😲", "😳", "🥺", "😢", "😭",
      "😤", "😠", "🤯", "😱", "😴", "🤗", "🤭", "🫡",
    ],
  },
  {
    id: "gestures",
    emojis: [
      "👍", "👎", "👏", "🙌", "🫶", "🙏", "🤝", "💪",
      "✌️", "🤞", "🤟", "🤘", "👌", "🤌", "👋", "🤚",
      "✋", "🖐️", "🤙", "☝️", "👆", "👇", "👈", "👉",
      "✍️", "🤳", "🙋", "🙆", "💁", "🧑‍💻", "👩‍🎓", "👨‍🎓",
    ],
  },
  {
    id: "work",
    emojis: [
      "💼", "💻", "🖥️", "📱", "⌨️", "📊", "📈", "📉",
      "📋", "📌", "📎", "📝", "✏️", "📚", "📖", "🎓",
      "🏫", "🏢", "💡", "🎯", "🚀", "⚡", "🏆", "🥇",
      "🎖️", "📣", "📢", "🔔", "📅", "⏰", "✅", "❌",
    ],
  },
  {
    id: "symbols",
    emojis: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍",
      "💖", "💗", "💓", "💞", "🔥", "✨", "⭐", "🌟",
      "💫", "🎉", "🎊", "🎈", "🎁", "🏅", "💯", "💥",
      "💬", "💭", "🗯️", "🎵", "🎶", "❓", "❗", "‼️",
    ],
  },
  {
    id: "lifestyle",
    emojis: [
      "☕", "🍵", "🧋", "🍕", "🍔", "🍜", "🍰", "🎂",
      "🥂", "🍻", "🚗", "✈️", "🚆", "🏠", "🌍", "🌏",
      "☀️", "🌤️", "⛅", "🌧️", "🌈", "🌸", "🍀", "🌻",
    ],
  },
];

const RECENT_STORAGE_KEY = "internhiring_recent_emojis";
const MAX_RECENT = 8;

export function loadRecentEmojis(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string" && v.length > 0).slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

export function rememberRecentEmoji(emoji: string): string[] {
  const next = [emoji, ...loadRecentEmojis().filter((item) => item !== emoji)].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private mode failures.
  }
  return next;
}

export function insertTextAtCursor(
  textarea: HTMLTextAreaElement | null,
  currentValue: string,
  setValue: (next: string) => void,
  insertion: string,
  maxLength = 4000,
): void {
  const start = textarea?.selectionStart ?? currentValue.length;
  const end = textarea?.selectionEnd ?? currentValue.length;
  const next = currentValue.slice(0, start) + insertion + currentValue.slice(end);
  if (next.length > maxLength) return;
  setValue(next);
  if (textarea) {
    const caret = start + insertion.length;
    window.requestAnimationFrame(() => {
      textarea.focus();
      try {
        textarea.setSelectionRange(caret, caret);
      } catch {
        // Ignore selection errors on unfocused elements.
      }
    });
  }
}
