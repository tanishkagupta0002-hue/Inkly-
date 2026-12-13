import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useBookmarks } from '../context/BookmarksContext.jsx';
import { useFollow } from '../context/FollowContext.jsx';
import { useStories } from '../context/StoriesContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Profile() {
  const { user, logout } = useAuth();
  const { saved } = useBookmarks();
  const { followed } = useFollow();
  const { userStories, removeStory, refresh } = useStories();
  const { show } = useToast();

  // Make sure the list reflects the latest drafts when the page opens.
  useEffect(() => {
    refresh();
  }, [refresh]);

  const initials = (user?.name || 'G')
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  async function handleDelete(story) {
    if (!window.confirm(`Delete “${story.title}”? This cannot be undone.`)) return;
    try {
      await removeStory(story.id);
      show('Story deleted', 'error');
    } catch (err) {
      show(err.message, 'error');
    }
  }

  const stats = [
    { label: 'Saved', value: saved.length },
    { label: 'Following', value: followed.length },
    { label: 'Your stories', value: userStories.length },
  ];

  if (user?.isGuest) {
    return (
      <div className="guest-box">
        <h1>You are browsing as a guest</h1>
        <p>Guests can read stories. Create an account to write, comment, like and save your profile.</p>
        <Link className="gradient-btn" to="/login">Sign in or create an account</Link>
      </div>
    );
  }

  return (
    <>
      <PageHero eyebrow="YOUR ACCOUNT" title={<>Hello, <span>{user?.name}</span></>}>
        {user?.email} · {user?.role === 'admin' ? 'Moderator' : 'Writer'}
      </PageHero>

      <section className="profile">
        <div className="profile-card">
          <div className="avatar big">{initials}</div>
          <div className="stat-grid">
            {stats.map((stat) => (
              <div key={stat.label} className="stat">
                <b>{stat.value}</b>
                <span>{stat.label}</span>
              </div>
            ))}
          </div>
          <Link className="gradient-btn small block" to="/write">New story</Link>
          <button className="ghost-btn block" onClick={logout}>Sign out</button>
        </div>

        <div className="profile-stories">
          <h2>Your stories</h2>
          {userStories.length === 0 ? (
            <p className="meta">You have not written anything yet. <Link className="link" to="/write">Start a draft</Link>.</p>
          ) : (
            userStories.map((story) => (
              <div key={story.id} className="user-story-row">
                <div>
                  <span className={`pill ${story.status === 'published' ? 'live' : ''}`}>
                    {story.status === 'published' ? 'Published' : 'Draft'}
                  </span>
                  <p className="story-title">{story.title || 'Untitled draft'}</p>
                  <span className="meta">Last edited {new Date(story.updatedAt).toLocaleString()}</span>
                </div>
                <div className="row-actions">
                  <Link className="ghost-btn small" to={`/write/${story.id}`}>Edit</Link>
                  {story.status === 'published' && (
                    <Link className="ghost-btn small" to={`/article/${story.id}`}>View</Link>
                  )}
                  <button className="ghost-btn small danger" onClick={() => handleDelete(story)}>Delete</button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </>
  );
}
