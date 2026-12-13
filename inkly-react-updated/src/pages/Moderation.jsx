import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import PageHero from '../components/PageHero.jsx';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Moderation() {
  const { user } = useAuth();
  const { show } = useToast();
  const [queue, setQueue] = useState([]);
  const [words, setWords] = useState([]);
  const [newWord, setNewWord] = useState('');
  const [error, setError] = useState('');
  const isAdmin = user?.role === 'admin';

  const load = useCallback(async () => {
    try {
      const [q, w] = await Promise.all([api('/moderation/queue'), api('/moderation/words')]);
      setQueue(q.comments);
      setWords(w.blockedWords);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  if (!isAdmin) return <Navigate to="/" replace />;

  async function decide(comment, action) {
    try {
      await api(`/moderation/comments/${comment.id}`, { method: 'POST', body: { action } });
      show(action === 'approve' ? 'Comment approved' : 'Comment rejected', action === 'approve' ? 'success' : 'error');
      await load();
    } catch (err) {
      show(err.message, 'error');
    }
  }

  async function saveWords(next) {
    try {
      const data = await api('/moderation/words', { method: 'PUT', body: { words: next } });
      setWords(data.blockedWords);
      show('Blocked words updated');
    } catch (err) {
      show(err.message, 'error');
    }
  }

  function addWord(event) {
    event.preventDefault();
    const word = newWord.trim().toLowerCase();
    if (!word) return;
    saveWords([...words, word]);
    setNewWord('');
  }

  const reported = queue.filter((c) => c.reportCount > 0).length;

  return (
    <>
      <PageHero eyebrow="MODERATION" title={<>Keep the <span>conversation</span> healthy.</>}>
        Comments that break a rule wait here until a moderator approves or rejects them.
      </PageHero>

      {error && <p className="form-error center">{error}</p>}

      <section className="stats-strip">
        <div><b>{queue.length}</b><span>Awaiting review</span></div>
        <div><b>{reported}</b><span>Reported by readers</span></div>
        <div><b>{words.length}</b><span>Blocked words</span></div>
      </section>

      <section className="mod-layout">
        <div>
          <h2>Review queue</h2>
          {queue.length === 0 && <p className="meta">Nothing to review. Well done.</p>}
          {queue.map((comment) => (
            <article key={comment.id} className="mod-card">
              <div className="comment-head">
                <strong>{comment.authorName}</strong>
                <span className="meta">on “{comment.articleTitle}”</span>
              </div>
              <p className="comment-body">{comment.body}</p>
              <p className="meta">
                Reason: {comment.reason || 'Unknown'} · Reports: {comment.reportCount ?? 0}
              </p>
              <div className="row-actions">
                <button className="gradient-btn small" onClick={() => decide(comment, 'approve')}>Approve</button>
                <button className="ghost-btn small danger" onClick={() => decide(comment, 'reject')}>Reject</button>
              </div>
            </article>
          ))}
        </div>

        <div>
          <h2>Blocked words</h2>
          <p className="meta">Comments containing these words (as whole words, any capitals) are held for review.</p>
          <div className="chip-list">
            {words.map((word) => (
              <span key={word} className="chip">
                {word}
                <button aria-label={`Remove ${word}`} onClick={() => saveWords(words.filter((w) => w !== word))}>✕</button>
              </span>
            ))}
          </div>
          <form className="add-word" onSubmit={addWord}>
            <label htmlFor="new-word" className="sr-only">New blocked word</label>
            <input id="new-word" value={newWord} onChange={(e) => setNewWord(e.target.value)} placeholder="Add a word or phrase" maxLength={40} />
            <button className="gradient-btn small" type="submit" disabled={!newWord.trim()}>Add</button>
          </form>
        </div>
      </section>
    </>
  );
}
