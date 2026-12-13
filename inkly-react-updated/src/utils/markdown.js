import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: true });

// Every link opens safely in a new tab. This runs for each element DOMPurify keeps.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer nofollow');
  }
});

// Two steps, in this order:
//   1. marked turns Markdown into HTML (it does not remove dangerous code).
//   2. DOMPurify removes scripts, event handlers and unsafe URLs from that HTML.
// Only the output of step 2 may be placed on the page.
export function renderMarkdown(source) {
  const html = marked.parse(source || '');
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style'],
  });
}
