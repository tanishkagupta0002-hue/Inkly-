import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import FormField from '../components/FormField.jsx';
import MarkdownToolbar from '../components/MarkdownToolbar.jsx';
import MarkdownPreview from '../components/MarkdownPreview.jsx';
import useForm from '../hooks/useForm.js';
import useAutosave from '../hooks/useAutosave.js';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useStories } from '../context/StoriesContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { categories } from '../data/content.js';
import { validatePublish } from '../utils/validators.js';

const EMPTY = { title: '', category: '', excerpt: '', body: '', seoTitle: '', metaDescription: '' };

export default function Write() {
  const { id: routeId } = useParams();
  const { user } = useAuth();
  const { refresh } = useStories();
  const { show } = useToast();
  const navigate = useNavigate();

  // useRef holds values that must survive re-renders without causing them.
  const idRef = useRef(routeId ?? null);
  const pendingCreate = useRef(null);   // stops two autosaves creating two drafts at once
  const textareaRef = useRef(null);

  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(Boolean(routeId));
  const [loadError, setLoadError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [view, setView] = useState('split');

  const { values, errors, setValues, handleChange, handleSubmit } = useForm(
    EMPTY,
    validatePublish,
    (submitted) => publish(submitted),
    { resetOnSuccess: false }
  );

  // Creates the draft on the first save, then updates it on later saves.
  const saveDraft = useCallback(
    async (fields) => {
      const body = {
        title: fields.title,
        excerpt: fields.excerpt,
        category: fields.category,
        body: fields.body,
        seoTitle: fields.seoTitle,
        metaDescription: fields.metaDescription,
      };

      if (idRef.current) {
        const data = await api(`/articles/${idRef.current}`, { method: 'PUT', body });
        setArticle(data.article);
        return data.article.id;
      }

      if (!pendingCreate.current) {
        pendingCreate.current = api('/articles', { method: 'POST', body })
          .then((data) => {
            idRef.current = data.article.id;
            // Update the address without re-mounting the editor, so typing is not interrupted.
            window.history.replaceState(null, '', `/write/${data.article.id}`);
            setArticle(data.article);
            refresh();
            return data.article.id;
          })
          .finally(() => {
            pendingCreate.current = null;
          });
      }
      return pendingCreate.current;
    },
    [refresh]
  );

  // Autosave is off for published stories, so readers never see half-finished edits.
  const isPublished = article?.status === 'published';
  const { status: saveStatus, savedAt } = useAutosave(values, saveDraft, {
    enabled: !loading && !loadError && !isPublished,
  });

  // Load an existing story when the URL contains an id.
  useEffect(() => {
    if (!routeId) return undefined;
    let cancelled = false;
    setLoading(true);
    api(`/articles/${routeId}`)
      .then(({ article: loaded }) => {
        if (cancelled) return;
        if (loaded.authorId !== user?.id) {
          setLoadError('You can only edit your own stories.');
          return;
        }
        setArticle(loaded);
        setValues({
          title: loaded.title,
          category: loaded.category,
          excerpt: loaded.excerpt,
          body: loaded.body,
          seoTitle: loaded.seoTitle || '',
          metaDescription: loaded.metaDescription || '',
        });
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    // Cleanup: ignore the response if the user leaves the page before it arrives.
    return () => {
      cancelled = true;
    };
  }, [routeId, user?.id, setValues]);

  async function publish(fields) {
    setPublishing(true);
    try {
      const id = await saveDraft(fields);
      await api(`/articles/${id}/publish`, { method: 'POST' });
      await refresh();
      show('Your story is live');
      navigate(`/article/${id}`);
    } catch (err) {
      show(err.message, 'error');
      setPublishing(false);
    }
  }

  async function handleManualSave() {
    try {
      await saveDraft(values);
      show('Draft saved');
    } catch (err) {
      show(err.message, 'error');
    }
  }

  async function unpublish() {
    try {
      const data = await api(`/articles/${idRef.current}/unpublish`, { method: 'POST' });
      setArticle(data.article);
      await refresh();
      show('Story moved back to drafts');
    } catch (err) {
      show(err.message, 'error');
    }
  }

  // Wraps the selected text in Markdown syntax and keeps the selection highlighted.
  function insertMarkdown({ before, after, placeholder }) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = el.value.slice(start, end) || placeholder;
    const next = el.value.slice(0, start) + before + selected + after + el.value.slice(end);
    setValues((prev) => ({ ...prev, body: next }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }

  const statusText = (() => {
    if (isPublished) return 'Published story: edits go live when you press Update live.';
    if (saveStatus === 'saving') return 'Saving…';
    if (saveStatus === 'saved' && savedAt) return `All changes saved at ${savedAt.toLocaleTimeString()}`;
    if (saveStatus === 'error') return 'Autosave failed. Check your connection, then press Save draft.';
    return 'Changes save automatically.';
  })();

  const words = values.body.trim().split(/\s+/).filter(Boolean).length;

  if (user?.isGuest) {
    return (
      <div className="guest-box">
        <h1>Writing needs an account</h1>
        <p>Guests can read and explore stories. Sign in or create an account to write your own.</p>
        <Link className="gradient-btn" to="/login">Sign in or create an account</Link>
      </div>
    );
  }

  if (loadError) {
    return (
      <section className="not-found">
        <h1>Editor unavailable</h1>
        <p>{loadError}</p>
        <Link className="gradient-btn" to="/profile">Back to your stories</Link>
      </section>
    );
  }

  return (
    <div className="editor-page">
      <header className="editor-bar">
        <div>
          <small className="eyebrow">{isPublished ? 'EDITING A PUBLISHED STORY' : 'DRAFT'}</small>
          <p className={`save-state ${saveStatus}`}>{loading ? 'Loading story…' : statusText}</p>
        </div>
        <div className="editor-actions">
          <div className="view-switch" role="group" aria-label="Layout">
            {['edit', 'split', 'preview'].map((mode) => (
              <button
                key={mode}
                type="button"
                className={view === mode ? 'active' : ''}
                aria-pressed={view === mode}
                onClick={() => setView(mode)}
              >
                {mode === 'edit' ? 'Write' : mode === 'preview' ? 'Preview' : 'Split'}
              </button>
            ))}
          </div>
          <button type="button" className="ghost-btn" onClick={handleManualSave}>Save draft</button>
          {isPublished && (
            <button type="button" className="ghost-btn" onClick={unpublish}>Unpublish</button>
          )}
          <button form="story-form" type="submit" className="gradient-btn" disabled={publishing || loading}>
            {publishing ? 'Publishing…' : isPublished ? 'Update live' : 'Publish'}
          </button>
        </div>
      </header>

      <form id="story-form" className={`editor-grid view-${view}`} onSubmit={handleSubmit} noValidate>
        <div className="editor-pane">
          <FormField label="Title" name="title" placeholder="A clear, specific headline"
            value={values.title} onChange={handleChange} error={errors.title} />

          <FormField label="Category" name="category" as="select"
            value={values.category} onChange={handleChange} error={errors.category}>
            <option value="">Choose a category</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </FormField>

          <FormField label="Short summary" name="excerpt" as="textarea"
            placeholder="One or two sentences readers see on the card"
            value={values.excerpt} onChange={handleChange} error={errors.excerpt} />

          <div className="form-field">
            <label htmlFor="body">Story (Markdown)</label>
            <MarkdownToolbar onInsert={insertMarkdown} />
            <textarea
              id="body"
              ref={textareaRef}
              name="body"
              className={`md-input ${errors.body ? 'invalid' : ''}`}
              value={values.body}
              onChange={handleChange}
              aria-invalid={Boolean(errors.body)}
              placeholder={'# Your heading\n\nWrite in **Markdown**. Separate paragraphs with a blank line.'}
            />
            <span className="meta">{words} words · about {Math.max(1, Math.ceil(words / 200))} min read</span>
            {errors.body && <span className="field-error">{errors.body}</span>}
          </div>

          <fieldset className="seo-box">
            <legend>Search engine settings</legend>
            <FormField label="SEO title" name="seoTitle" placeholder="Shown in search results (50 to 60 characters ideal)"
              value={values.seoTitle} onChange={handleChange} error={errors.seoTitle} />
            <span className={`meta ${values.seoTitle.length > 60 ? 'warn' : ''}`}>{values.seoTitle.length}/60</span>

            <FormField label="Meta description" name="metaDescription" as="textarea"
              placeholder="A short summary for search results (120 to 160 characters ideal)"
              value={values.metaDescription} onChange={handleChange} error={errors.metaDescription} />
            <span className={`meta ${values.metaDescription.length > 160 ? 'warn' : ''}`}>{values.metaDescription.length}/160</span>

            <p className="meta">Search preview</p>
            <div className="serp-preview">
              <div className="serp-url">inkly.app › article › {article?.id ?? 'new-story'}</div>
              <div className="serp-title">{(values.seoTitle || values.title || 'Your story title').slice(0, 60)}</div>
              <div className="serp-desc">{(values.metaDescription || values.excerpt || 'Your summary appears here.').slice(0, 160)}</div>
            </div>
          </fieldset>
        </div>

        <aside className="editor-preview" aria-label="Live preview">
          <small className="eyebrow">LIVE PREVIEW</small>
          <MarkdownPreview source={values.body} />
        </aside>
      </form>
    </div>
  );
}
