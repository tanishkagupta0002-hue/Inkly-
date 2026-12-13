import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ArticleCard from '../components/ArticleCard.jsx';
import BookmarkButton from '../components/BookmarkButton.jsx';
import ReadingProgress from '../components/ReadingProgress.jsx';
import Comments from '../components/Comments.jsx';
import MarkdownPreview from '../components/MarkdownPreview.jsx';
import NotFound from './NotFound.jsx';
import useScrollProgress from '../hooks/useScrollProgress.js';
import useDocumentMeta from '../hooks/useDocumentMeta.js';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useStories } from '../context/StoriesContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { categoryName } from '../data/content.js';

export default function Article() {
  const { id } = useParams();
  const { user } = useAuth();
  const { allArticles } = useStories();
  const { show } = useToast();
  const articleRef = useRef(null);
  const { percent } = useScrollProgress(articleRef);
  const [article, setArticle] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | missing
  const [copied, setCopied] = useState(false);

  // Fetch the story whenever the id changes. The cancel flag stops stale responses being shown.
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    api(`/articles/${id}`)
      .then((data) => {
        if (!cancelled) {
          setArticle(data.article);
          setStatus('ready');
          if (data.article.status === 'published') {
            api(`/articles/${id}/view`, { method: 'POST' })
              .then((viewData) => {
                if (!cancelled) setArticle((current) => current ? { ...current, views: viewData.views } : current);
              })
              .catch(() => {});
          }
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('missing');
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  // SEO: the SEO title and meta description written by the author take priority.
  useDocumentMeta({
    title: article?.seoTitle || article?.title,
    description: article?.metaDescription || article?.excerpt,
  });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      show('Link copied to clipboard');
    } catch {
      show('Could not copy the link', 'error');
    }
  }

  if (status === 'loading') return <div className="page-loader">LOADING STORY…</div>;
  if (status === 'missing' || !article) return <NotFound />;

  const isDraft = article.status === 'draft';
  const canEdit = Boolean(user?.id) && user.id === article.authorId;
  const related = allArticles
    .filter((a) => a.category === article.category && a.id !== article.id)
    .slice(0, 3);

  return (
    <>
      <ReadingProgress percent={percent} />
      <article className="article-page" ref={articleRef}>
        {isDraft && <div className="draft-banner">Draft: only you can see this story.</div>}
        <Link className="back-link" to="/explore">← Back to stories</Link>
        <span className="tag block">{categoryName(article.category)}</span>
        <h1>{article.title}</h1>
        <p className="meta">
          {article.author} · {article.readTime} min read · {article.views || 0} views · {Math.round(percent)}% read
        </p>
        <div className="article-actions">
          {!isDraft && <BookmarkButton articleId={article.id} />}
          <button className="ghost-btn" onClick={copyLink}>{copied ? 'Copied ✓' : 'Copy link'}</button>
          {canEdit && <Link className="ghost-btn" to={`/write/${article.id}`}>Edit</Link>}
        </div>
        {article.image && <img className="article-hero" src={article.image} alt="" />}
        <MarkdownPreview source={article.body} className="md-preview article-text" />
      </article>

      {!isDraft && (
        <div className="article-wrap">
          <Comments articleId={article.id} />
        </div>
      )}

      {related.length > 0 && (
        <section className="related">
          <h2>More in {categoryName(article.category)}</h2>
          <div className="article-grid">
            {related.map((a) => <ArticleCard key={a.id} article={a} />)}
          </div>
        </section>
      )}
    </>
  );
}
