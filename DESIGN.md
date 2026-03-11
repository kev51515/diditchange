# DidItChange — Product Design Document

> **Version:** 1.0
> **Date:** 2026-03-11
> **Status:** Draft

---

## 1. Product Overview

**DidItChange** is a multi-user web application that lets users monitor any public website for changes and get notified — in-app and by email — when something relevant shifts. Users have fine-grained control over *what* they watch on each page: the full page, specific HTML elements, or keyword appearances and disappearances.

### Core Value Proposition

| Problem | Solution |
|---|---|
| You can't manually check 10 sites every day | Automated polling on your schedule |
| "The whole page changed but I only care about the price" | Per-monitor content filters (selectors, keywords) |
| You missed a change that happened at 3am | Email + in-app history with a visual diff |
| You want to share the tool with others | Multi-user accounts with isolated monitor workspaces |

---

## 2. User Roles

| Role | Description |
|---|---|
| **Owner** | The first registered user (you). Has access to all monitors. |
| **User** | Any registered user. Sees only their own monitors. |

> Future: Admin role, teams/shared monitors. Out of scope for v1.

---

## 3. User Stories

### Authentication
- As a user, I can register with email and password.
- As a user, I can log in and receive a session token.
- As a user, I can reset my password via email.

### Monitor Management
- As a user, I can create a new monitor by providing a URL and a name.
- As a user, I can configure how often the monitor checks the URL.
- As a user, I can configure *what* to watch on the page (full page, CSS selectors, keywords, or a mix).
- As a user, I can pause and resume a monitor without deleting it.
- As a user, I can delete a monitor and all its history.
- As a user, I can edit any monitor setting at any time.

### Change Detection
- As a user, I can see a list of all changes detected across all my monitors.
- As a user, I can open a specific change and see a visual diff of what changed.
- As a user, I can mark a change as "read."
- As a user, I can see when each monitor was last checked and what its current status is.

### Notifications
- As a user, I receive an email when a monitor detects a change.
- As a user, I see an in-app badge/count of unread changes.
- As a user, I can disable email notifications per monitor or globally.

### Settings
- As a user, I can update my email and password.
- As a user, I can set a global default check interval for new monitors.

---

## 4. Feature Specification

### 4.1 Monitor Configuration

Each monitor has the following configurable fields:

| Field | Type | Description |
|---|---|---|
| `name` | string | Human-readable label (e.g., "Apple iPhone Price") |
| `url` | string | Full URL to monitor |
| `check_interval` | enum | `30m`, `1h`, `8h`, `1d`, `1w` |
| `watch_mode` | enum | `full_page`, `css_selector`, `keyword`, `mixed` |
| `css_selectors` | string[] | Optional. List of CSS selectors to isolate (e.g., `.price`, `#stock-status`) |
| `keywords` | object[] | Optional. `{ word: string, condition: "appears" \| "disappears" }` |
| `is_active` | boolean | Whether the monitor is currently polling |
| `notify_email` | boolean | Whether to send email on change (default: true) |

#### Watch Mode Details

- **`full_page`** — The entire visible text content of the page is diffed. Any change triggers an alert.
- **`css_selector`** — Only the inner text/HTML of matching elements is monitored. Changes outside those selectors are ignored.
- **`keyword`** — No diffing. The page is scanned for specified keywords. Alert fires when a keyword *appears* (wasn't there before) or *disappears* (was there before). Multiple keywords supported.
- **`mixed`** — Any combination of selectors AND keywords. Both are evaluated independently; either can trigger an alert.

### 4.2 Change Detection Pipeline

For each monitor when its check time arrives:

```
1. Fetch URL (HTTP GET with browser-like headers)
2. Parse HTML with Cheerio
3. Apply content filter based on watch_mode:
   - full_page   → extract visible text (strip scripts/styles)
   - css_selector → extract inner text of matching nodes
   - keyword      → check presence/absence of each keyword
   - mixed        → apply both selector extraction AND keyword check
4. Compare against last stored snapshot:
   - Text content: compute SHA-256 hash, compare hashes first (fast)
   - If hash differs: run text diff to identify changed lines
   - Keywords: compare boolean presence list against previous
5. If change detected:
   - Save new Snapshot record
   - Create Change record with diff data
   - Enqueue notification(s) for the user
6. If no change: update monitor.last_checked_at only
7. On fetch error: record error, increment error_count, do NOT overwrite last snapshot
```

### 4.3 Diff Format

Changes are stored and displayed as a **line-by-line diff**:

```
- Old line (removed/changed)
+ New line (added/changed)
  Unchanged line
```

For keyword monitors, the diff is simpler:

```
APPEARED: "sold out"
DISAPPEARED: "in stock"
```

### 4.4 Notification System

**In-app:**
- Unread change count shown in the nav bar.
- Changes feed shows all monitors' recent changes, newest first.
- Each change card shows: monitor name, URL, timestamp, brief diff preview, read/unread state.

**Email:**
- Sent immediately when a change is detected (not batched in v1).
- Contains: monitor name, URL, timestamp, diff excerpt (first 20 changed lines), link to full diff in app.
- Uses a simple HTML email template.

---

## 5. Data Models

### `users`
```
id              UUID, PK
email           VARCHAR, UNIQUE, NOT NULL
password_hash   VARCHAR, NOT NULL
name            VARCHAR
email_verified  BOOLEAN, DEFAULT false
notify_email    BOOLEAN, DEFAULT true        -- global email pref
default_interval ENUM('30m','1h','8h','1d','1w'), DEFAULT '1h'
created_at      TIMESTAMP
updated_at      TIMESTAMP
```

### `monitors`
```
id              UUID, PK
user_id         UUID, FK → users.id, CASCADE DELETE
name            VARCHAR, NOT NULL
url             TEXT, NOT NULL
check_interval  ENUM('30m','1h','8h','1d','1w'), NOT NULL
watch_mode      ENUM('full_page','css_selector','keyword','mixed'), NOT NULL
css_selectors   JSONB, DEFAULT []            -- array of selector strings
keywords        JSONB, DEFAULT []            -- array of { word, condition }
is_active       BOOLEAN, DEFAULT true
notify_email    BOOLEAN, DEFAULT true
last_checked_at TIMESTAMP
next_check_at   TIMESTAMP                    -- computed; indexed for polling
last_status     ENUM('ok','error','changed','pending'), DEFAULT 'pending'
error_count     INTEGER, DEFAULT 0
error_message   TEXT
created_at      TIMESTAMP
updated_at      TIMESTAMP
```

### `snapshots`
```
id              UUID, PK
monitor_id      UUID, FK → monitors.id, CASCADE DELETE
content_hash    VARCHAR(64)                  -- SHA-256 of extracted content
content_text    TEXT                         -- extracted/filtered text
keyword_state   JSONB                        -- { "sold out": false, "in stock": true }
fetched_at      TIMESTAMP
```

### `changes`
```
id              UUID, PK
monitor_id      UUID, FK → monitors.id, CASCADE DELETE
prev_snapshot_id UUID, FK → snapshots.id
curr_snapshot_id UUID, FK → snapshots.id
diff_text       TEXT                         -- unified diff string
change_summary  VARCHAR                      -- e.g., "3 lines changed, 1 keyword appeared"
is_read         BOOLEAN, DEFAULT false
detected_at     TIMESTAMP
```

### `notifications`
```
id              UUID, PK
user_id         UUID, FK → users.id
change_id       UUID, FK → changes.id
channel         ENUM('in_app','email')
sent_at         TIMESTAMP
read_at         TIMESTAMP
```

---

## 6. API Design

Base path: `/api/v1`
Auth: Bearer JWT in `Authorization` header.

### Auth
```
POST   /auth/register          Body: { email, password, name }
POST   /auth/login             Body: { email, password }  → { token }
POST   /auth/logout
POST   /auth/forgot-password   Body: { email }
POST   /auth/reset-password    Body: { token, newPassword }
```

### Monitors
```
GET    /monitors               List all monitors for auth user
POST   /monitors               Create monitor
GET    /monitors/:id           Get single monitor
PATCH  /monitors/:id           Update monitor fields
DELETE /monitors/:id           Delete monitor + history
POST   /monitors/:id/pause     Set is_active = false
POST   /monitors/:id/resume    Set is_active = true
POST   /monitors/:id/check     Trigger immediate manual check
```

### Changes
```
GET    /changes                List all changes (paginated, filterable by monitor_id)
GET    /changes/:id            Get single change with full diff
PATCH  /changes/:id/read       Mark as read
POST   /changes/read-all       Mark all as read
```

### Snapshots
```
GET    /monitors/:id/snapshots  List snapshot history for a monitor (metadata only)
```

### User / Settings
```
GET    /user/me                Get current user profile
PATCH  /user/me                Update name, email, default_interval, notify_email
PATCH  /user/me/password       Change password
```

---

## 7. Frontend Architecture

**Stack:** Vite + React + TypeScript + React Router v6 + TanStack Query v5 + Tailwind CSS

### Routes

```
/                    → Redirect to /dashboard if logged in, else landing page
/login               → Login form
/register            → Registration form
/forgot-password     → Request reset email
/reset-password      → Set new password (token in URL)

/dashboard           → Monitor grid with live status, unread badge
/monitors/new        → Create monitor form (multi-step)
/monitors/:id        → Monitor detail: config summary, change history, last diff
/monitors/:id/edit   → Edit monitor form

/changes             → Global change feed (all monitors)
/changes/:id         → Full diff view for a single change

/settings            → Account settings, notification preferences
```

### Component Tree (high level)

```
<App>
  <AuthProvider>               ← JWT stored in memory + httpOnly cookie
    <Router>
      <PublicLayout>           ← Landing, Login, Register
      <PrivateLayout>          ← All authenticated pages
        <Sidebar>              ← Nav links + unread change count badge
        <TopBar>               ← User menu, global notifications bell
        <Outlet>               ← Page content
```

### Key UI Components

- **MonitorCard** — Status indicator (ok/error/changed/pending), last checked, next check countdown, quick actions (pause/resume/check now).
- **WatchModeBuilder** — Step-by-step wizard to configure `watch_mode`, selectors, and keywords in one form.
- **DiffViewer** — Renders a unified diff with syntax highlighting (green = added, red = removed).
- **KeywordStatusTable** — For keyword monitors, shows each keyword and its current presence state.
- **ChangeTimeline** — Chronological list of changes for a given monitor.
- **NotificationBadge** — Unread count indicator in sidebar.

---

## 8. Backend Architecture

**Stack:** Node.js + Express + TypeScript + Prisma ORM + PostgreSQL

### Folder Structure

```
server/
  src/
    routes/         ← Express route handlers (auth, monitors, changes, user)
    services/
      fetcher.ts    ← HTTP page fetching (axios + cheerio)
      extractor.ts  ← Content extraction by watch_mode
      differ.ts     ← Text diff + keyword comparison
      notifier.ts   ← Email dispatch (Nodemailer)
      scheduler.ts  ← Polling scheduler (node-cron or BullMQ)
    middleware/
      auth.ts       ← JWT verification middleware
      errorHandler.ts
    prisma/         ← Prisma schema + migrations
    utils/
      hash.ts       ← SHA-256 utility
      diff.ts       ← Unified diff generation
    index.ts        ← App entry point
```

### Scheduler Design

**MVP (node-cron):**
- A single cron job runs every minute.
- Queries `monitors` where `is_active = true AND next_check_at <= NOW()`.
- Processes each due monitor sequentially (or with a concurrency limit of ~5).
- After each check, updates `next_check_at = NOW() + interval`.

**Production upgrade path (BullMQ + Redis):**
- Each monitor gets a delayed job scheduled for its `next_check_at`.
- After processing, the job re-enqueues itself with the next delay.
- Enables horizontal scaling, retries, and job visibility.

### Page Fetching Strategy

| Page Type | Tool | Notes |
|---|---|---|
| Static HTML | axios + cheerio | Fast, no browser needed |
| JS-rendered (SPAs) | Puppeteer (optional) | Heavier; add as opt-in per monitor |

MVP ships with axios/cheerio only. Puppeteer support is a v2 feature behind a "JavaScript rendering" toggle.

---

## 9. Tech Stack Summary

| Layer | Technology |
|---|---|
| Frontend | Vite + React + TypeScript |
| Styling | Tailwind CSS |
| State / Data Fetching | TanStack Query v5 |
| Routing | React Router v6 |
| Backend | Node.js + Express + TypeScript |
| ORM | Prisma |
| Database | PostgreSQL |
| Job Scheduling | node-cron (MVP) → BullMQ + Redis (v2) |
| HTML Parsing | Cheerio |
| Diff Engine | `diff` npm package |
| Email | Nodemailer + SMTP (e.g., Gmail, Resend, SendGrid) |
| Auth | JWT (short-lived access token) + bcrypt |
| Env Config | dotenv |

---

## 10. Development Phases

### Phase 1 — Core (MVP)
- [ ] Project scaffolding (Vite frontend, Express backend, Prisma + PostgreSQL)
- [ ] Auth: register, login, JWT middleware
- [ ] Monitor CRUD: create, list, edit, delete, pause/resume
- [ ] Scheduler: node-cron, full-page watch mode only
- [ ] Snapshot storage + SHA-256 diffing
- [ ] Change records + in-app change feed
- [ ] DiffViewer component
- [ ] Basic email notification (Nodemailer)

### Phase 2 — Content Filters
- [ ] CSS selector extraction (Cheerio)
- [ ] Keyword watch mode
- [ ] Mixed watch mode
- [ ] WatchModeBuilder UI wizard
- [ ] Per-monitor email toggle

### Phase 3 — Polish & Multi-user
- [ ] Password reset flow
- [ ] User settings page
- [ ] Mark as read / unread badges
- [ ] Manual "Check Now" button
- [ ] Snapshot history view
- [ ] Error state handling UI (fetch failures, invalid URLs)

### Phase 4 — Scale
- [ ] BullMQ + Redis job queue
- [ ] Puppeteer opt-in for JS-rendered pages
- [ ] Rate limiting per user (max N active monitors)
- [ ] Admin panel (manage users, view system health)

---

## 11. Open Questions / Decisions

| Question | Decision |
|---|---|
| How long to retain snapshots? | Keep last 50 per monitor (configurable later) |
| What if the URL requires auth/cookies? | Out of scope v1; add "request headers" field in v2 |
| Duplicate monitors for same URL? | Allowed — user's responsibility |
| How to handle redirects? | Follow up to 5 redirects automatically |
| Rate limit per user? | Max 20 active monitors per user in v1 |
| Email provider? | User configures SMTP in `.env`; no vendor lock-in |
| CORS? | Frontend dev server proxied through Vite; production served from same origin or configured CORS list |

---

*End of Design Document*
