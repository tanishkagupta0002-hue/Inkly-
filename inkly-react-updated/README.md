# Inkly: stories, comments and moderation (React)

Dark Inkly theme. Readers can browse as a **guest** or create an account to write, comment, like and reply. Moderators approve or reject held comments.

## Run it (one command)

You need Node.js 18.11 or newer (https://nodejs.org).

```bash
npm install
npm run dev
```

Open the address shown in the terminal (usually http://localhost:5173). The API runs inside the same dev server, so you do not start a second server.

### Try it
- **Continue as Guest**: read every story and browse. Guests cannot write, comment or like.
- **Create an account**: enter a name, email and a password of 6+ characters. Signing in again with the same email and password returns you to your account.
- **Moderator**: set `ADMIN_EMAIL` to your email before you start the server (Windows PowerShell: `$env:ADMIN_EMAIL="you@example.com"; npm run dev`; Mac/Linux: `ADMIN_EMAIL=you@example.com npm run dev`). Sign up with that email and a **Moderation** link appears.

Data is saved to `server/data/db.json`. Delete that file to reset the site.

## Production build

```bash
npm run build     # builds the app into dist/
npm start         # serves the app and the API on http://localhost:4000
```

## Deploy (Render, free)

1. Push this folder to a GitHub repository.
2. On https://render.com choose **New > Blueprint** and pick the repository. `render.yaml` sets the build command (`npm install && npm run build`) and start command (`npm start`).
3. Set `ADMIN_EMAIL` in the Render environment settings.
4. Open the live link Render gives you.

On Render's free plan files are erased on restart, so accounts and stories reset. For permanent data, add a persistent disk and set `DATA_DIR` to its mount path.

## Features

| Feature | Where |
|---|---|
| Guest browsing, sign in, create account | `src/pages/Login.jsx`, `src/context/AuthContext.jsx` |
| Markdown editor with live preview and sanitising | `src/pages/Write.jsx`, `src/utils/markdown.js` (marked + DOMPurify) |
| Drafts, publishing and autosave | `src/hooks/useAutosave.js`, `src/pages/Write.jsx` |
| Comments, replies, likes and reports | `src/components/Comments.jsx` |
| Moderation (blocked words, links, reports, approval queue) | `src/pages/Moderation.jsx`, `server/api.js`, `server/moderation.js` |
| SEO titles and meta descriptions | `src/pages/Write.jsx`, `src/hooks/useDocumentMeta.js` |

## Moderation rules
- A comment is held for review if it contains a blocked word (whole words, any capitals) or a link.
- Readers can report a comment. Three reports hide it until a moderator checks it.
- Comments are limited to 1000 characters, and each user waits 15 seconds between comments.
- Blocked words are edited in the Moderation page.

## Security
- Passwords are hashed with scrypt and a random salt.
- Session tokens are random 256-bit values kept on the server.
- Drafts are visible only to their author and moderators.
- Markdown is sanitised with DOMPurify before it is shown. Comments are plain text.

## Project structure
```
server/
  api.js          all API routes (built-in http module, no Express)
  auth.js         password hashing, sessions, roles
  moderation.js   automatic comment rules
  db.js           JSON storage with safe writes
  index.js        production server (static app + API)
src/              React app (pages, components, context, hooks, utils)
vite.config.js    dev server, which also mounts the API
```

## Limits
- Data is a JSON file, which suits a demo or a small site. Use a database for many users.
- Single-page apps are not indexed as well as server-rendered pages. Prerendering would fix this.
- Sessions do not expire yet, and there is no email verification or password reset.


## Inkly platform improvements (project extension)
- **Admin analytics dashboard** at `/admin`: administrator-only totals for users, published stories, drafts, article views and comments; top-read stories and category distribution.
- **Article view tracking**: published article visits are recorded by the API and displayed on the article page. An author preview does not inflate the author's own view count.
- **Protected moderation**: moderation queue and blocked-word management remain server-side admin-only routes.
- **Admin setup**: copy `.env.example` to `.env`, set `ADMIN_EMAIL` to the moderator account email, start the server, then create/sign in with that exact email. Use a strong password. Admin privileges are assigned by the server, not by a client-side form.
- **Run locally**: `npm install`, `npm run build`, then `npm start`. Open `http://localhost:4000`. For development, run `npm run dev`; the Vite middleware also serves the API.
- **Data storage note**: this demonstration stores application data in `server/data/db.json`. Back up that file. For production or multiple server instances, migrate to a transactional database and add persistent session expiry, email verification, CSRF/origin protections, rate limiting, and automated backups.


## Automated testing (new)

Inkly includes Vitest, React Testing Library, jest-dom and user-event for frontend tests.

```bash
npm install
npm test          # run all tests once
npm run test:watch # re-run tests while editing
```

Current tests cover email/login/contact/story-publishing validation and the reusable FormField component (labelled input, typing and accessible validation feedback). Add further component and integration tests as new features are developed.
