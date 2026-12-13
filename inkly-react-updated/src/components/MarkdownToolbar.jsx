// Buttons that wrap the selected text in Markdown syntax. The parent does the actual editing.
const ACTIONS = [
  { label: 'B', title: 'Bold', before: '**', after: '**', placeholder: 'bold text' },
  { label: 'I', title: 'Italic', before: '*', after: '*', placeholder: 'italic text' },
  { label: 'H2', title: 'Heading', before: '## ', after: '', placeholder: 'Heading' },
  { label: '“ ”', title: 'Quote', before: '> ', after: '', placeholder: 'Quote' },
  { label: '•', title: 'Bullet list', before: '- ', after: '', placeholder: 'List item' },
  { label: '1.', title: 'Numbered list', before: '1. ', after: '', placeholder: 'List item' },
  { label: '<>', title: 'Inline code', before: '`', after: '`', placeholder: 'code' },
  { label: 'Link', title: 'Link', before: '[', after: '](https://)', placeholder: 'link text' },
];

export default function MarkdownToolbar({ onInsert }) {
  return (
    <div className="md-toolbar" role="toolbar" aria-label="Formatting">
      {ACTIONS.map((action) => (
        <button
          key={action.title}
          type="button"
          title={action.title}
          aria-label={action.title}
          onClick={() => onInsert(action)}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}
