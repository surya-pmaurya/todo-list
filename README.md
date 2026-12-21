# Todo List Application

A full-stack **Daily Todo Tracker** built with **React**, **Vite**, **Tailwind CSS**, **Express**, and **SQLite** (`better-sqlite3`), featuring per-user authentication and date-wise todo history so you can review what you accomplished on any past date.

## Features

- **Default Admin Accounts (Accountant):** Two default admin accounts are seeded in SQLite automatically (`shyamrareinfra@gmail.com` — Shyam Maurya, and `suryarareinfra@gmail.com` — Surya Maurya, password `Admin@123`, role `Accountant`). Admins can view every user's daily reports by date and assign tasks to any team member.
- **Role-Based Site User Registration & Isolation:** New sign-ups are always created as standard `user` accounts with a construction site role (`Operator`, `Supervisor`, `Engineer`, `Site Engineer`, `Foreman`, `Safety Officer`, `Surveyor`, `Storekeeper`, `Technician`, `Electrician`, `Helper`). Regular users can only view and manage their own tasks (including tasks assigned to them by an admin).
- **Daily-Wise Saving, Descriptions & History:** Todos support optional task descriptions and are saved by date (`YYYY-MM-DD`). Pick any date with the calendar selector, step through days with Previous/Next/Today buttons, or click any date in **Saved Dates History** to inspect past tasks.
- **Persistent SQLite Storage:** Ready to run locally or deploy online as a single Node.js web service.

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS, Context API (`TodoContext`)
- **Backend:** Express 5 (`server/app.js`, `server/index.js`, `server/auth.js`)
- **Database:** SQLite via `better-sqlite3` (`server/db.js`) with WAL mode enabled

## API Endpoints

### Auth
- `POST /api/auth/register` — Create a standard user account (`{ name, email, mobile, password, siteRole }` — Indian mobile required)
- `POST /api/auth/login` — Log in (`{ email, password }`)
- `POST /api/auth/logout` — Log out and invalidate session
- `GET /api/auth/me` — Get currently signed-in user
- `PATCH /api/auth/me` — Update signed-in user's profile (`{ name?, mobile?, photoUrl? }`)
- `DELETE /api/auth/me` — Delete currently signed-in user's own account and todos

### Todos (Authenticated)
- `GET /api/health` — Health check (`{ status: "ok", database: "sqlite" }`)
- `GET /api/todos?date=YYYY-MM-DD` — List the signed-in user's todos (optionally filtered by date)
- `GET /api/todos/dates` — List dates with saved todos and completion counts
- `POST /api/todos` — Create a todo (`{ todo, description?, completed?, todoDate? }`)
- `PATCH /api/todos/:id` — Update todo text, `description`, `completed`, or `todoDate`
- `DELETE /api/todos/:id` — Delete a todo

### Admin (Admin Only — Other Admins Hidden & Protected)
- `GET /api/admin/users` — List all site users (`account_type = 'user'`)
- `POST /api/admin/users` — Create a site user account (`{ name, email, password, siteRole }`)
- `DELETE /api/admin/users/:id` — Delete a site user account (`403` for admin accounts)
- `GET /api/admin/reports?date=YYYY-MM-DD&userId=...` — View daily reports for site users
- `GET /api/admin/dates` — List all dates with site user activity
- `POST /api/admin/tasks` — Assign a task to a site user (`{ userId, todo, description?, todoDate? }`)
- `PATCH /api/admin/todos/:id` & `DELETE /api/admin/todos/:id` — Manage any site user task

## Local Development

### Prerequisites
- Node.js 20 or higher
- npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Development Servers
```bash
npm run dev
```
This starts both:
- Express + SQLite API server on `http://localhost:3001` (stores data in `./data/todos.db`)
- Vite dev server on `http://localhost:5173` (proxies `/api/*` requests to `:3001`)

### 3. Run Tests & Lint
```bash
npm test
npm run lint
```

### 4. Production Preview Locally
```bash
npm run build
npm start
```
Then open `http://localhost:3001`. Express serves both the `/api/*` endpoints and the built React app from `dist/`.

## Deploying Online

Because SQLite stores data in a file on disk, **mount a persistent disk/volume** on your hosting platform and point `DATABASE_PATH` to that mounted directory so your users and todos survive restarts and redeploys.

### Environment Variables
| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | HTTP port (automatically set by most hosts) |
| `DATABASE_PATH` | `./data/todos.db` | Path to the SQLite database file |
| `CORS_ORIGIN` | *(same-origin)* | Optional comma-separated origins if frontend is hosted separately |

### Option 1: Railway (Recommended — using `railway.toml` & `Dockerfile`)
1. Push this repository to GitHub.
2. On [Railway](https://railway.com), click **New Project → Deploy from GitHub repo** and select `todo-list`.
   (`railway.toml` automatically configures the `Dockerfile` build and `/api/health` healthcheck.)
3. In your Railway service, open **Volumes** (or canvas → **Add Volume**) and mount a volume at:
   ```text
   /app/data
   ```
   *(The `Dockerfile` already sets `DATABASE_PATH=/app/data/todos.db`.)*
4. Go to **Settings → Networking → Generate Domain** to get your live HTTPS URL.

### Option 2: Render (using `render.yaml`)
1. Push this repository to GitHub/GitLab.
2. Create a **New Blueprint** in Render and select the repo (uses `render.yaml`, which mounts a persistent disk at `/var/data` with `DATABASE_PATH=/var/data/todos.db`).
   *(Note: Render persistent disks require a paid instance tier.)*

### Option 3: Fly.io / Any Docker Host
1. Deploy using the included `Dockerfile`.
2. Attach a persistent volume mounted at `/app/data`.
3. Set `DATABASE_PATH=/app/data/todos.db`.
