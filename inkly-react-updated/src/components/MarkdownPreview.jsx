import { useMemo } from 'react';
import { renderMarkdown } from '../utils/markdown.js';

// Renders Markdown as sanitised HTML. The only place dangerouslySetInnerHTML is used in the app.
export default function MarkdownPreview({ source, className = 'md-preview' }) {
  const html = useMemo(() => renderMarkdown(source), [source]);
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
