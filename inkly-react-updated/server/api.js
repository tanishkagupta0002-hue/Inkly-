// Every API route, written with Node's built-in http module (no Express needed).
// handleApi(req, res) returns true when it handled the request, false otherwise.
import { randomBytes, randomUUID } from 'node:crypto';
import { db, save } from './db.js';
import { hashPassword, verifyPassword, isAdminEmail, withRole, optionalUser } from './auth.js';
import { checkComment, REPORT_THRESHOLD, MAX_COMMENT_LENGTH, COMMENT_COOLDOWN_MS } from './moderation.js';
import { categories } from '../src/data/content.js';

const VALID_CATEGORIES = new Set(categories.map((c) => c.slug));
const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1488590528505-98d2b5aba04b?auto=format&fit=crop&w=1200&q=85';
const MAX_BODY_BYTES = 200 * 1024;
const lastCommentAt = new Map();
const now = () => Date.now();

class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

function send(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Request is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Invalid request body.'));
      }
    });
    req.on('error', reject);
  });
}

function requireUser(user) {
  if (!user) throw new HttpError(401, 'Please sign in to continue.');
  return user;
}

function requireOwner(article, user) {
  if (!article) throw new HttpError(404, 'Story not found.');
  if (article.authorId !== user.id) throw new HttpError(403, 'You can only change your own stories.');
  return article;
}

function slugify(text) {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60) || 'story'
  );
}

function readTime(markdown) {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

// Accepts only known fields, trims text, and enforces length limits.
function sanitizeArticle(input = {}) {
  const text = (key, max) => String(input[key] ?? '').trim().slice(0, max);
  const category = String(input.category ?? '');
  return {
    title: text('title', 150),
    excerpt: text('excerpt', 300),
    category: VALID_CATEGORIES.has(category) ? category : '',
    body: String(input.body ?? '').slice(0, 50000),
    seoTitle: text('seoTitle', 70),
    metaDescription: text('metaDescription', 200),
  };
}

function publishProblems(article) {
  const problems = {};
  if (article.title.length < 5) problems.title = 'Title should be at least 5 characters.';
  if (!article.category) problems.category = 'Choose a category.';
  if (article.excerpt.length < 20) problems.excerpt = 'Summary should be at least 20 characters.';
  if (article.body.trim().length < 100) problems.body = 'Story should be at least 100 characters.';
  return problems;
}

function presentComment(comment, viewer) {
  return {
    id: comment.id,
    articleId: comment.articleId,
    parentId: comment.parentId,
    authorName: comment.authorName,
    body: comment.body,
    status: comment.status,
    createdAt: comment.createdAt,
    likeCount: comment.likes.length,
    likedByMe: viewer ? comment.likes.includes(viewer.id) : false,
    mine: viewer ? comment.userId === viewer.id : false,
    reportCount: viewer?.role === 'admin' ? comment.reports.length : undefined,
    reason: viewer?.role === 'admin' ? comment.reason : undefined,
  };
}

function findArticle(id) {
  return db().articles.find((a) => a.id === id);
}

function findComment(id) {
  return db().comments.find((c) => c.id === id);
}

// ----- Route handlers -----
const handlers = {
  health: () => ({ ok: true }),

  login: ({ body }) => {
    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (name.length < 2) throw new HttpError(400, 'Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');

    const state = db();
    let user = state.users.find((u) => u.email === email);
    if (user) {
      if (!verifyPassword(password, user.passwordHash)) {
        throw new HttpError(401, 'Incorrect password for this email.');
      }
    } else {
      user = {
        id: randomUUID(),
        name,
        email,
        passwordHash: hashPassword(password),
        role: isAdminEmail(email) ? 'admin' : 'writer',
        createdAt: now(),
      };
      state.users.push(user);
    }

    const token = randomBytes(32).toString('hex');
    state.sessions[token] = user.id;
    save();
    return { token, user: withRole(user) };
  },

  logout: ({ user, req }) => {
    requireUser(user);
    delete db().sessions[req.token];
    save();
    return { ok: true };
  },

  listArticles: () => ({
    articles: db()
      .articles.filter((a) => a.status === 'published')
      .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0)),
  }),

  myArticles: ({ user }) => {
    requireUser(user);
    return {
      articles: db()
        .articles.filter((a) => a.authorId === user.id)
        .sort((a, b) => b.updatedAt - a.updatedAt),
    };
  },

  getArticle: ({ params, user }) => {
    const article = findArticle(params.id);
    const canSeeDraft = user && (user.id === article?.authorId || user.role === 'admin');
    if (!article || (article.status === 'draft' && !canSeeDraft)) {
      throw new HttpError(404, 'Story not found.');
    }
    return { article: { ...article, views: article.views || 0 } };
  },

  recordArticleView: ({ params, user }) => {
    const article = findArticle(params.id);
    if (!article || article.status !== 'published') throw new HttpError(404, 'Story not found.');
    // Do not inflate public engagement metrics when an author previews their own work.
    if (!user || user.id !== article.authorId) {
      article.views = (article.views || 0) + 1;
      article.lastViewedAt = now();
      save();
    }
    return { views: article.views || 0 };
  },

  adminAnalytics: () => {
    const state = db();
    const published = state.articles.filter((a) => a.status === 'published');
    const drafts = state.articles.filter((a) => a.status === 'draft');
    const approvedComments = state.comments.filter((c) => c.status === 'approved');
    const pendingComments = state.comments.filter((c) => c.status === 'pending');
    const totalViews = published.reduce((sum, a) => sum + (a.views || 0), 0);
    const topStories = [...published]
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 5)
      .map((a) => ({ id: a.id, title: a.title, author: a.author, views: a.views || 0, category: a.category }));
    const byCategory = {};
    published.forEach((a) => { byCategory[a.category] = (byCategory[a.category] || 0) + 1; });
    return {
      totals: {
        users: state.users.length,
        published: published.length,
        drafts: drafts.length,
        comments: state.comments.length,
        pendingComments: pendingComments.length,
        approvedComments: approvedComments.length,
        views: totalViews,
      },
      topStories,
      byCategory: Object.entries(byCategory).map(([category, count]) => ({ category, count })),
      recentStories: [...published].sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0))
        .slice(0, 5).map((a) => ({ id: a.id, title: a.title, author: a.author, publishedAt: a.publishedAt })),
    };
  },

  createArticle: ({ body, user }) => {
    requireUser(user);
    const fields = sanitizeArticle(body);
    const id = `${slugify(fields.title)}-${randomBytes(3).toString('hex')}`;
    const article = {
      id,
      ...fields,
      author: user.name,
      authorId: user.id,
      readTime: readTime(fields.body),
      image: DEFAULT_IMAGE,
      status: 'draft',
      isUserStory: true,
      featured: false,
      createdAt: now(),
      updatedAt: now(),
      publishedAt: null,
    };
    db().articles.push(article);
    save();
    return { article };
  },

  updateArticle: ({ params, body, user }) => {
    requireUser(user);
    const article = requireOwner(findArticle(params.id), user);
    const fields = sanitizeArticle({ ...article, ...body });
    Object.assign(article, fields, { readTime: readTime(fields.body), updatedAt: now() });
    save();
    return { article };
  },

  publishArticle: ({ params, user }) => {
    requireUser(user);
    const article = requireOwner(findArticle(params.id), user);
    const problems = publishProblems(article);
    if (Object.keys(problems).length > 0) {
      throw new HttpError(422, Object.values(problems)[0], { problems });
    }
    article.status = 'published';
    article.publishedAt = article.publishedAt || now();
    article.updatedAt = now();
    save();
    return { article };
  },

  unpublishArticle: ({ params, user }) => {
    requireUser(user);
    const article = requireOwner(findArticle(params.id), user);
    article.status = 'draft';
    article.updatedAt = now();
    save();
    return { article };
  },

  deleteArticle: ({ params, user }) => {
    requireUser(user);
    const state = db();
    const article = state.articles.find((a) => a.id === params.id);
    if (!article) throw new HttpError(404, 'Story not found.');
    if (article.authorId !== user.id && user.role !== 'admin') {
      throw new HttpError(403, 'You can only delete your own stories.');
    }
    state.articles = state.articles.filter((a) => a.id !== article.id);
    state.comments = state.comments.filter((c) => c.articleId !== article.id);
    save();
    return { ok: true };
  },

  listComments: ({ params, user }) => {
    const comments = db()
      .comments.filter(
        (c) => c.articleId === params.id && (c.status === 'approved' || (user && c.userId === user.id))
      )
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((c) => presentComment(c, user));
    return { comments };
  },

  createComment: ({ params, body, user }) => {
    requireUser(user);
    const state = db();
    const article = findArticle(params.id);
    if (!article || article.status !== 'published') throw new HttpError(404, 'Story not found.');

    const text = String(body.body ?? '').trim();
    const parentId = body.parentId || null;

    if (text.length < 2) throw new HttpError(400, 'Comment is too short.');
    if (text.length > MAX_COMMENT_LENGTH) {
      throw new HttpError(400, `Comments are limited to ${MAX_COMMENT_LENGTH} characters.`);
    }

    const last = lastCommentAt.get(user.id);
    if (last && now() - last < COMMENT_COOLDOWN_MS) {
      throw new HttpError(429, 'Please wait a few seconds before commenting again.');
    }

    if (parentId) {
      // Replies go one level deep, to an approved top-level comment on the same article.
      const parent = state.comments.find((c) => c.id === parentId);
      if (!parent || parent.articleId !== article.id || parent.parentId || parent.status !== 'approved') {
        throw new HttpError(400, 'You cannot reply to this comment.');
      }
    }

    const verdict = checkComment(text, state.blockedWords);
    const comment = {
      id: randomUUID(),
      articleId: article.id,
      parentId,
      userId: user.id,
      authorName: user.name,
      body: text,
      status: verdict.hold ? 'pending' : 'approved',
      reason: verdict.hold ? verdict.reason : null,
      likes: [],
      reports: [],
      createdAt: now(),
    };
    state.comments.push(comment);
    lastCommentAt.set(user.id, now());
    save();

    return {
      comment: presentComment(comment, user),
      message: verdict.hold ? 'Your comment is awaiting moderation.' : 'Comment posted.',
    };
  },

  likeComment: ({ params, user }) => {
    requireUser(user);
    const comment = findComment(params.id);
    if (!comment || comment.status !== 'approved') throw new HttpError(404, 'Comment not found.');
    const index = comment.likes.indexOf(user.id);
    if (index >= 0) comment.likes.splice(index, 1);
    else comment.likes.push(user.id);
    save();
    return { likeCount: comment.likes.length, likedByMe: comment.likes.includes(user.id) };
  },

  reportComment: ({ params, user }) => {
    requireUser(user);
    const comment = findComment(params.id);
    if (!comment || comment.status !== 'approved') throw new HttpError(404, 'Comment not found.');
    if (!comment.reports.includes(user.id)) comment.reports.push(user.id);
    if (comment.reports.length >= REPORT_THRESHOLD) {
      comment.status = 'pending';
      comment.reason = 'Reported by readers';
    }
    save();
    return { ok: true };
  },

  moderationQueue: () => {
    const state = db();
    const comments = state.comments
      .filter((c) => c.status === 'pending')
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((c) => ({
        ...presentComment(c, { role: 'admin' }),
        articleTitle: state.articles.find((a) => a.id === c.articleId)?.title ?? 'Unknown story',
      }));
    return { comments };
  },

  moderateComment: ({ params, body }) => {
    const comment = findComment(params.id);
    if (!comment) throw new HttpError(404, 'Comment not found.');
    if (body.action !== 'approve' && body.action !== 'reject') {
      throw new HttpError(400, 'Action must be approve or reject.');
    }
    comment.status = body.action === 'approve' ? 'approved' : 'rejected';
    comment.reports = [];
    save();
    return { ok: true };
  },

  getWords: () => ({ blockedWords: db().blockedWords }),

  setWords: ({ body }) => {
    if (!Array.isArray(body.words)) throw new HttpError(400, 'Send a list of words.');
    const cleaned = [
      ...new Set(body.words.map((w) => String(w).trim().toLowerCase()).filter((w) => w && w.length <= 40)),
    ].slice(0, 200);
    db().blockedWords = cleaned;
    save();
    return { blockedWords: cleaned };
  },
};

// ----- Routing table -----
// auth: 'required' | 'optional' | 'none'. admin: true means moderators only.
const ROUTES = [
  { method: 'GET', path: '/health', handler: handlers.health, auth: 'none' },
  { method: 'POST', path: '/auth/login', handler: handlers.login, auth: 'none' },
  { method: 'POST', path: '/auth/logout', handler: handlers.logout, auth: 'optional' },
  { method: 'GET', path: '/articles', handler: handlers.listArticles, auth: 'none' },
  { method: 'GET', path: '/me/articles', handler: handlers.myArticles, auth: 'optional' },
  { method: 'GET', path: '/articles/:id', handler: handlers.getArticle, auth: 'optional' },
  { method: 'POST', path: '/articles/:id/view', handler: handlers.recordArticleView, auth: 'optional' },
  { method: 'GET', path: '/admin/analytics', handler: handlers.adminAnalytics, auth: 'optional', admin: true },
  { method: 'POST', path: '/articles', handler: handlers.createArticle, auth: 'optional', status: 201 },
  { method: 'PUT', path: '/articles/:id', handler: handlers.updateArticle, auth: 'optional' },
  { method: 'POST', path: '/articles/:id/publish', handler: handlers.publishArticle, auth: 'optional' },
  { method: 'POST', path: '/articles/:id/unpublish', handler: handlers.unpublishArticle, auth: 'optional' },
  { method: 'DELETE', path: '/articles/:id', handler: handlers.deleteArticle, auth: 'optional' },
  { method: 'GET', path: '/articles/:id/comments', handler: handlers.listComments, auth: 'optional' },
  { method: 'POST', path: '/articles/:id/comments', handler: handlers.createComment, auth: 'optional', status: 201 },
  { method: 'POST', path: '/comments/:id/like', handler: handlers.likeComment, auth: 'optional' },
  { method: 'POST', path: '/comments/:id/report', handler: handlers.reportComment, auth: 'optional' },
  { method: 'GET', path: '/moderation/queue', handler: handlers.moderationQueue, auth: 'optional', admin: true },
  { method: 'POST', path: '/moderation/comments/:id', handler: handlers.moderateComment, auth: 'optional', admin: true },
  { method: 'GET', path: '/moderation/words', handler: handlers.getWords, auth: 'optional', admin: true },
  { method: 'PUT', path: '/moderation/words', handler: handlers.setWords, auth: 'optional', admin: true },
];

function compile(path) {
  const pattern = path.replace(/:([a-zA-Z]+)/g, '([^/]+)');
  return new RegExp(`^${pattern}$`);
}

const COMPILED = ROUTES.map((route) => ({ ...route, regex: compile(route.path), names: [...route.path.matchAll(/:([a-zA-Z]+)/g)].map((m) => m[1]) }));

export async function handleApi(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return false;

  const path = url.pathname.slice('/api'.length) || '/';
  let pathFound = false;
  let route = null;
  let params = {};

  for (const candidate of COMPILED) {
    const match = candidate.regex.exec(path);
    if (!match) continue;
    pathFound = true;
    if (candidate.method !== req.method) continue;
    route = candidate;
    params = Object.fromEntries(candidate.names.map((name, i) => [name, decodeURIComponent(match[i + 1])]));
    break;
  }

  if (!route) {
    send(res, pathFound ? 405 : 404, { error: pathFound ? 'Method not allowed.' : 'Not found.' });
    return true;
  }

  try {
    const body = req.method === 'POST' || req.method === 'PUT' ? await readBody(req) : {};
    let user = null;
    if (route.auth !== 'none') user = optionalUser(req);
    if (route.auth === 'required') requireUser(user);
    if (route.admin && user?.role !== 'admin') throw new HttpError(403, 'Moderators only.');

    const result = await route.handler({ req, params, body, user });
    send(res, route.status || 200, result);
  } catch (err) {
    if (err instanceof HttpError) {
      send(res, err.status, { error: err.message, ...(err.extra || {}) });
    } else {
      console.error(err);
      send(res, 500, { error: 'Something went wrong. Please try again.' });
    }
  }
  return true;
}
