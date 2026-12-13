import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import PageHero from '../components/PageHero.jsx';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const number = (value) => new Intl.NumberFormat().format(value || 0);

export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api('/admin/analytics');
      setData(result);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') load();
  }, [user?.role, load]);

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const metrics = [
    ['Total users', data?.totals.users, 'Accounts registered'],
    ['Published stories', data?.totals.published, 'Live on Inkly'],
    ['Drafts', data?.totals.drafts, 'Work in progress'],
    ['Article views', data?.totals.views, 'Reader visits recorded'],
    ['Comments', data?.totals.comments, 'Community activity'],
    ['Awaiting review', data?.totals.pendingComments, 'Needs moderator attention'],
  ];

  return (
    <>
      <PageHero eyebrow="INKLY ADMIN" title={<>Your platform, <span>at a glance.</span></>}>
        Monitor publishing activity, reader engagement and community health from one place.
      </PageHero>

      <section className="admin-dashboard">
        <div className="admin-toolbar">
          <div>
            <p className="eyebrow">PLATFORM OVERVIEW</p>
            <p className="meta">Live totals from the Inkly application database.</p>
          </div>
          <div className="row-actions">
            <Link className="ghost-btn small" to="/moderation">Open moderation</Link>
            <button className="gradient-btn small" onClick={load} disabled={loading}>
              {loading ? 'Refreshing…' : 'Refresh data'}
            </button>
          </div>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}
        {loading && !data ? <div className="admin-loading">Loading platform analytics…</div> : data && (
          <>
            <div className="admin-metrics">
              {metrics.map(([label, value, hint]) => (
                <article className="admin-metric" key={label}>
                  <span>{label}</span>
                  <strong>{number(value)}</strong>
                  <small>{hint}</small>
                </article>
              ))}
            </div>

            <div className="admin-panels">
              <section className="admin-panel">
                <div className="section-heading compact">
                  <div><h2>Most-read <span>stories</span></h2><p>Ranked by recorded article views.</p></div>
                </div>
                {data.topStories.length ? data.topStories.map((story, index) => (
                  <Link className="admin-story-row" to={`/article/${story.id}`} key={story.id}>
                    <b className="admin-rank">{String(index + 1).padStart(2, '0')}</b>
                    <span><strong>{story.title}</strong><small>{story.author} · {story.category}</small></span>
                    <b>{number(story.views)} <small>views</small></b>
                  </Link>
                )) : <p className="meta">No published stories yet.</p>}
              </section>

              <section className="admin-panel">
                <div className="section-heading compact">
                  <div><h2>Content <span>mix</span></h2><p>Published stories by category.</p></div>
                </div>
                {data.byCategory.length ? data.byCategory.map((item) => {
                  const max = Math.max(...data.byCategory.map((x) => x.count), 1);
                  return (
                    <div className="category-metric" key={item.category}>
                      <div><span>{item.category}</span><b>{item.count}</b></div>
                      <div className="metric-track"><i style={{ width: `${(item.count / max) * 100}%` }} /></div>
                    </div>
                  );
                }) : <p className="meta">Category statistics will appear after stories are published.</p>}
                <div className="admin-health">
                  <span>Approved comments <b>{number(data.totals.approvedComments)}</b></span>
                  <span>Pending review <b>{number(data.totals.pendingComments)}</b></span>
                </div>
              </section>
            </div>
          </>
        )}
      </section>
    </>
  );
}
