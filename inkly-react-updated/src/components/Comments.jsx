import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

// Comments are shown as plain text. React escapes them, so they cannot inject HTML or scripts.
export default function Comments({ articleId }) {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user) && !user.isGuest;
  const { show } = useToast();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api(`/articles/${articleId}/comments`);
      setComments(data.comments);
    } catch (err) {
      show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [articleId, show]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  async function postComment(body, parentId = null) {
    const data = await api(`/articles/${articleId}/comments`, { method: 'POST', body: { body, parentId } });
    show(data.message, data.comment.status === 'pending' ? 'error' : 'success');
    await load();
  }

  async function handleTopLevel(event) {
    event.preventDefault();
    if (!text.trim()) return;
    setSubmitting(true);
    try {
      await postComment(text.trim());
      setText('');
    } catch (err) {
      show(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleLike(comment) {
    try {
      const data = await api(`/comments/${comment.id}/like`, { method: 'POST' });
      setComments((list) =>
        list.map((c) => (c.id === comment.id ? { ...c, likeCount: data.likeCount, likedByMe: data.likedByMe } : c))
      );
    } catch (err) {
      show(err.message, 'error');
    }
  }

  async function report(comment) {
    try {
      await api(`/comments/${comment.id}/report`, { method: 'POST' });
      show('Thanks. A moderator will review this comment.');
    } catch (err) {
      show(err.message, 'error');
    }
  }

  const topLevel = comments.filter((c) => !c.parentId);
  const repliesTo = (id) => comments.filter((c) => c.parentId === id);

  return (
    <section className="comments" aria-labelledby="comments-heading">
      <h2 id="comments-heading">Comments ({comments.filter((c) => c.status === 'approved').length})</h2>

      {isAuthenticated ? (
        <form className="comment-form" onSubmit={handleTopLevel}>
          <label htmlFor="new-comment" className="sr-only">Your comment</label>
          <textarea
            id="new-comment"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            placeholder="Share your thoughts (plain text, up to 1000 characters)"
          />
          <div className="comment-form-footer">
            <span className="meta">{text.length}/1000</span>
            <button className="gradient-btn" type="submit" disabled={submitting || !text.trim()}>
              {submitting ? 'Posting…' : 'Post comment'}
            </button>
          </div>
        </form>
      ) : (
        <p className="meta">Sign in to join the conversation.</p>
      )}

      {loading && <p className="meta">Loading comments…</p>}
      {!loading && topLevel.length === 0 && <p className="meta">No comments yet. Be the first.</p>}

      <ul className="comment-list">
        {topLevel.map((comment) => (
          <CommentItem
            key={comment.id}
            comment={comment}
            replies={repliesTo(comment.id)}
            canInteract={isAuthenticated}
            onLike={toggleLike}
            onReport={report}
            onReply={postComment}
          />
        ))}
      </ul>
    </section>
  );
}

function CommentItem({ comment, replies, canInteract, onLike, onReport, onReply }) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const { show } = useToast();
  const pending = comment.status === 'pending';

  async function submitReply(event) {
    event.preventDefault();
    if (!replyText.trim()) return;
    try {
      await onReply(replyText.trim(), comment.id);
      setReplyText('');
      setReplyOpen(false);
    } catch (err) {
      show(err.message, 'error');
    }
  }

  return (
    <li className={`comment ${pending ? 'pending' : ''}`}>
      <div className="comment-head">
        <strong>{comment.authorName}</strong>
        <span className="meta">{new Date(comment.createdAt).toLocaleDateString()}</span>
        {pending && <span className="pill">Awaiting moderation</span>}
      </div>
      <p className="comment-body">{comment.body}</p>

      <div className="comment-actions">
        <button
          type="button"
          className={`like-btn ${comment.likedByMe ? 'liked' : ''}`}
          aria-pressed={comment.likedByMe}
          disabled={!canInteract || pending}
          onClick={() => onLike(comment)}
        >
          ♥ {comment.likeCount}
        </button>
        {canInteract && !pending && (
          <button type="button" className="ghost-btn small" onClick={() => setReplyOpen((o) => !o)}>
            Reply
          </button>
        )}
        {canInteract && !pending && !comment.mine && (
          <button type="button" className="ghost-btn small" onClick={() => onReport(comment)}>
            Report
          </button>
        )}
      </div>

      {replyOpen && (
        <form className="reply-form" onSubmit={submitReply}>
          <label htmlFor={`reply-${comment.id}`} className="sr-only">Your reply</label>
          <textarea
            id={`reply-${comment.id}`}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            maxLength={1000}
            placeholder="Write a reply"
          />
          <button className="gradient-btn small" type="submit" disabled={!replyText.trim()}>Reply</button>
        </form>
      )}

      {replies.length > 0 && (
        <ul className="reply-list">
          {replies.map((reply) => (
            <li key={reply.id} className={`comment reply ${reply.status === 'pending' ? 'pending' : ''}`}>
              <div className="comment-head">
                <strong>{reply.authorName}</strong>
                <span className="meta">{new Date(reply.createdAt).toLocaleDateString()}</span>
                {reply.status === 'pending' && <span className="pill">Awaiting moderation</span>}
              </div>
              <p className="comment-body">{reply.body}</p>
              <div className="comment-actions">
                <button
                  type="button"
                  className={`like-btn ${reply.likedByMe ? 'liked' : ''}`}
                  aria-pressed={reply.likedByMe}
                  disabled={!canInteract || reply.status === 'pending'}
                  onClick={() => onLike(reply)}
                >
                  ♥ {reply.likeCount}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
