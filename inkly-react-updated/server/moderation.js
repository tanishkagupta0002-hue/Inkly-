// Automatic moderation rules. Comments that break a rule are held as "pending"
// for a human moderator instead of being published straight away.

export const REPORT_THRESHOLD = 3;      // reports before a visible comment is hidden again
export const MAX_COMMENT_LENGTH = 1000;
export const COMMENT_COOLDOWN_MS = 15000;

const LINK_PATTERN = /(https?:\/\/|www\.)\S+/i;

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Returns { hold: true, reason } or { hold: false }.
// The reason is stored for moderators; it never reveals the blocked word to the commenter.
export function checkComment(text, blockedWords) {
  const lower = text.toLowerCase();
  const matched = blockedWords.some((word) => {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(word)}([^a-z0-9]|$)`, 'i');
    return pattern.test(lower);
  });
  if (matched) return { hold: true, reason: 'Contains a blocked word' };
  if (LINK_PATTERN.test(text)) return { hold: true, reason: 'Contains a link' };
  return { hold: false };
}
