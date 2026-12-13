// Tiny JSON "database" stored in server/data/db.json.
// Good for a demo or a small site. Use a real database for production.
import fs from 'node:fs';
import path from 'node:path';
import { articles as seedArticles } from '../src/data/content.js';

// process.cwd() is the project folder when you run npm scripts.
const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'server', 'data');
const FILE = path.join(DATA_DIR, 'db.json');
const DEFAULT_BLOCKED_WORDS = ['spam', 'scam', 'free money', 'buy now', 'casino'];

let state = null;

function seed() {
  const now = Date.now();
  return {
    users: [],
    sessions: {},
    blockedWords: DEFAULT_BLOCKED_WORDS,
    comments: [],
    articles: seedArticles.map((a) => ({
      ...a,
      body: Array.isArray(a.body) ? a.body.join('\n\n') : a.body,
      status: 'published',
      authorId: null,
      seoTitle: '',
      metaDescription: '',
      isUserStory: false,
      views: 0,
      createdAt: now,
      updatedAt: now,
      publishedAt: now,
    })),
  };
}

export function load() {
  if (state) return state;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(FILE)) {
    state = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } else {
    state = seed();
    save();
  }
  return state;
}

export function db() {
  return load();
}

// Write to a temporary file, then rename, so a crash cannot leave half-written JSON.
export function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, FILE);
}
