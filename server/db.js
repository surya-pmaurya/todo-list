import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import {
  CONSTRUCTION_SITE_ROLES,
  SESSION_TTL_DAYS,
  generateSessionToken,
  getTodayIsoDate,
  hashPassword,
  verifyPassword,
} from "./auth.js";

const DEFAULT_DB_PATH = path.resolve(process.cwd(), "data", "todos.db");

const DEFAULT_ADMINS = [
  {
    name: "Shyam Maurya",
    email: "shyamrareinfra@gmail.com",
    password: process.env.DEFAULT_ADMIN_PASSWORD || "Admin@123",
    accountType: "admin",
    siteRole: "Accountant",
  },
  {
    name: "Surya Maurya",
    email: "suryarareinfra@gmail.com",
    password: process.env.DEFAULT_ADMIN_PASSWORD || "Admin@123",
    accountType: "admin",
    siteRole: "Accountant",
  },
];

function mapTodoRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    assignedBy: row.assigned_by ?? null,
    assignedByName: row.assigned_by_name ?? null,
    todo: row.todo,
    description: row.description ?? "",
    completed: Boolean(row.completed),
    todoDate: row.todo_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    mobile: row.mobile || "",
    photoUrl: row.photo_url || "",
    accountType: row.account_type || "user",
    siteRole: row.site_role || "Site Engineer",
    createdAt: row.created_at,
  };
}

function migrateTablesIfNeeded(db) {
  const userCols = db.prepare("PRAGMA table_info(users)").all();
  if (userCols.length > 0) {
    const userColNames = new Set(userCols.map((c) => c.name));
    if (!userColNames.has("account_type")) {
      db.exec(
        "ALTER TABLE users ADD COLUMN account_type TEXT NOT NULL DEFAULT 'user';"
      );
    }
    if (!userColNames.has("site_role")) {
      db.exec(
        "ALTER TABLE users ADD COLUMN site_role TEXT NOT NULL DEFAULT 'Site Engineer';"
      );
    }
    if (!userColNames.has("mobile")) {
      db.exec("ALTER TABLE users ADD COLUMN mobile TEXT NOT NULL DEFAULT '';");
    }
    if (!userColNames.has("photo_url")) {
      db.exec("ALTER TABLE users ADD COLUMN photo_url TEXT NOT NULL DEFAULT '';");
    }
  }

  const todoCols = db.prepare("PRAGMA table_info(todos)").all();
  if (todoCols.length > 0) {
    const colNames = new Set(todoCols.map((c) => c.name));
    if (!colNames.has("user_id")) {
      db.exec(
        "ALTER TABLE todos ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;"
      );
    }
    if (!colNames.has("assigned_by")) {
      db.exec(
        "ALTER TABLE todos ADD COLUMN assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL;"
      );
    }
    if (!colNames.has("todo_date")) {
      db.exec("ALTER TABLE todos ADD COLUMN todo_date TEXT;");
      db.exec("UPDATE todos SET todo_date = date(created_at) WHERE todo_date IS NULL;");
    }
    if (!colNames.has("description")) {
      db.exec("ALTER TABLE todos ADD COLUMN description TEXT NOT NULL DEFAULT '';");
    }
  }
}

/**
 * Opens (or creates) the SQLite database, ensures schemas, migrations, and default admins exist,
 * and returns user, session, todo, and admin report helpers.
 */
export function createTodoDatabase(dbPath = process.env.DATABASE_PATH || DEFAULT_DB_PATH) {
  const isMemory = dbPath === ":memory:";
  const resolvedPath = isMemory ? ":memory:" : path.resolve(dbPath);

  if (!isMemory) {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new Database(resolvedPath);

  if (!isMemory) {
    db.pragma("journal_mode = WAL");
  }
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      mobile TEXT NOT NULL DEFAULT '',
      photo_url TEXT NOT NULL DEFAULT '',
      account_type TEXT NOT NULL DEFAULT 'user' CHECK (account_type IN ('admin', 'user')),
      site_role TEXT NOT NULL DEFAULT 'Site Engineer',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS todos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      todo TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
      todo_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  migrateTablesIfNeeded(db);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_todos_user_date ON todos(user_id, todo_date, id DESC);
    CREATE INDEX IF NOT EXISTS idx_todos_date ON todos(todo_date, user_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  `);

  // User statements
  const findUserByEmailStmt = db.prepare(
    "SELECT id, name, email, mobile, photo_url, password_hash, account_type, site_role, created_at FROM users WHERE email = ?"
  );
  const findUserByIdStmt = db.prepare(
    "SELECT id, name, email, mobile, photo_url, account_type, site_role, created_at FROM users WHERE id = ?"
  );
  const insertUserStmt = db.prepare(
    "INSERT INTO users (name, email, password_hash, mobile, photo_url, account_type, site_role) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  const updateUserProfileStmt = db.prepare(
    "UPDATE users SET name = ?, mobile = ?, photo_url = ? WHERE id = ?"
  );
  const promoteAdminStmt = db.prepare(
    "UPDATE users SET account_type = 'admin', site_role = ? WHERE id = ?"
  );
  const listNonAdminUsersStmt = db.prepare(
    "SELECT id, name, email, mobile, photo_url, account_type, site_role, created_at FROM users WHERE account_type = 'user' ORDER BY name COLLATE NOCASE ASC"
  );
  const deleteUserStmt = db.prepare("DELETE FROM users WHERE id = ?");
  const insertSiteRoleStmt = db.prepare(
    "INSERT OR IGNORE INTO site_roles (name) VALUES (?)"
  );
  const listSiteRolesStmt = db.prepare(
    "SELECT name FROM site_roles ORDER BY id ASC"
  );

  for (const roleName of CONSTRUCTION_SITE_ROLES) {
    insertSiteRoleStmt.run(roleName);
  }

  // Seed default admin accounts idempotently
  for (const admin of DEFAULT_ADMINS) {
    const existing = findUserByEmailStmt.get(admin.email);
    if (!existing) {
      insertUserStmt.run(
        admin.name,
        admin.email.toLowerCase(),
        hashPassword(admin.password),
        "",
        "",
        admin.accountType,
        admin.siteRole
      );
    } else if (existing.account_type !== "admin" || existing.site_role !== admin.siteRole) {
      promoteAdminStmt.run(admin.siteRole, existing.id);
    }
  }

  // Session statements
  const insertSessionStmt = db.prepare(
    "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', ?))"
  );
  const findSessionUserStmt = db.prepare(`
    SELECT u.id, u.name, u.email, u.mobile, u.photo_url, u.account_type, u.site_role, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > datetime('now')
  `);
  const deleteSessionStmt = db.prepare("DELETE FROM sessions WHERE token = ?");
  const pruneExpiredSessionsStmt = db.prepare(
    "DELETE FROM sessions WHERE expires_at <= datetime('now')"
  );

  // Todo statements
  const listTodosStmt = db.prepare(`
    SELECT t.id, t.user_id, t.assigned_by, a.name AS assigned_by_name,
           t.todo, t.description, t.completed, t.todo_date, t.created_at, t.updated_at
    FROM todos t
    LEFT JOIN users a ON a.id = t.assigned_by
    WHERE t.user_id = ?
    ORDER BY t.todo_date DESC, t.id DESC
  `);
  const listTodosByDateStmt = db.prepare(`
    SELECT t.id, t.user_id, t.assigned_by, a.name AS assigned_by_name,
           t.todo, t.description, t.completed, t.todo_date, t.created_at, t.updated_at
    FROM todos t
    LEFT JOIN users a ON a.id = t.assigned_by
    WHERE t.user_id = ? AND t.todo_date = ?
    ORDER BY t.id DESC
  `);
  const listTodoDatesStmt = db.prepare(`
    SELECT
      todo_date AS date,
      COUNT(*) AS total,
      SUM(completed) AS completed
    FROM todos
    WHERE user_id = ? AND todo_date IS NOT NULL
    GROUP BY todo_date
    ORDER BY todo_date DESC
  `);
  const listAllTodoDatesStmt = db.prepare(`
    SELECT
      t.todo_date AS date,
      COUNT(*) AS total,
      SUM(t.completed) AS completed
    FROM todos t
    JOIN users u ON u.id = t.user_id
    WHERE u.account_type = 'user' AND t.todo_date IS NOT NULL
    GROUP BY t.todo_date
    ORDER BY t.todo_date DESC
  `);
  const getTodoByIdStmt = db.prepare(`
    SELECT t.id, t.user_id, t.assigned_by, a.name AS assigned_by_name,
           t.todo, t.description, t.completed, t.todo_date, t.created_at, t.updated_at
    FROM todos t
    LEFT JOIN users a ON a.id = t.assigned_by
    WHERE t.id = ?
  `);
  const getTodoForUserStmt = db.prepare(`
    SELECT t.id, t.user_id, t.assigned_by, a.name AS assigned_by_name,
           t.todo, t.description, t.completed, t.todo_date, t.created_at, t.updated_at
    FROM todos t
    LEFT JOIN users a ON a.id = t.assigned_by
    WHERE t.id = ? AND t.user_id = ?
  `);
  const insertTodoStmt = db.prepare(
    "INSERT INTO todos (user_id, assigned_by, todo, description, completed, todo_date) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const updateTodoForUserStmt = db.prepare(
    "UPDATE todos SET todo = ?, description = ?, completed = ?, todo_date = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?"
  );
  const updateTodoByIdStmt = db.prepare(
    "UPDATE todos SET todo = ?, description = ?, completed = ?, todo_date = ?, updated_at = datetime('now') WHERE id = ?"
  );
  const deleteTodoForUserStmt = db.prepare(
    "DELETE FROM todos WHERE id = ? AND user_id = ?"
  );
  const deleteTodoByIdStmt = db.prepare("DELETE FROM todos WHERE id = ?");

  return {
    dbPath: resolvedPath,

    createUser({ name, email, password, mobile = "", photoUrl = "", siteRole = "Site Engineer" }) {
      const normalizedEmail = email.trim().toLowerCase();
      const existing = findUserByEmailStmt.get(normalizedEmail);
      if (existing) {
        return { error: "EMAIL_EXISTS" };
      }

      const passwordHash = hashPassword(password);
      // Self-registered accounts are always standard 'user' accounts
      const info = insertUserStmt.run(
        name.trim(),
        normalizedEmail,
        passwordHash,
        mobile,
        photoUrl,
        "user",
        siteRole
      );
      return { user: mapUserRow(findUserByIdStmt.get(info.lastInsertRowid)) };
    },

    updateUserProfile(id, { name, mobile, photoUrl }) {
      const existing = findUserByIdStmt.get(id);
      if (!existing) return null;

      const nextName = name !== undefined ? name.trim() : existing.name;
      const nextMobile = mobile !== undefined ? mobile : existing.mobile;
      const nextPhoto = photoUrl !== undefined ? photoUrl : existing.photo_url;

      updateUserProfileStmt.run(nextName, nextMobile, nextPhoto, id);
      return mapUserRow(findUserByIdStmt.get(id));
    },

    getUserById(id) {
      return mapUserRow(findUserByIdStmt.get(id));
    },

    listUsers() {
      return listNonAdminUsersStmt.all().map(mapUserRow);
    },

    listSiteRoles() {
      return listSiteRolesStmt.all().map((r) => r.name);
    },

    deleteUser(id) {
      const info = deleteUserStmt.run(id);
      return info.changes > 0;
    },

    getTodoById(id) {
      return mapTodoRow(getTodoByIdStmt.get(id));
    },

    authenticateUser({ email, password }) {
      const normalizedEmail = email.trim().toLowerCase();
      const row = findUserByEmailStmt.get(normalizedEmail);
      if (!row || !verifyPassword(password, row.password_hash)) {
        return null;
      }
      return mapUserRow(row);
    },

    createSession(userId) {
      pruneExpiredSessionsStmt.run();
      const token = generateSessionToken();
      insertSessionStmt.run(token, userId, `+${SESSION_TTL_DAYS} days`);
      return token;
    },

    getUserBySessionToken(token) {
      if (!token) return null;
      return mapUserRow(findSessionUserStmt.get(token));
    },

    deleteSession(token) {
      if (!token) return;
      deleteSessionStmt.run(token);
    },

    listTodos(userId, todoDate) {
      if (todoDate) {
        return listTodosByDateStmt.all(userId, todoDate).map(mapTodoRow);
      }
      return listTodosStmt.all(userId).map(mapTodoRow);
    },

    listTodoDates(userId) {
      return listTodoDatesStmt.all(userId).map((row) => ({
        date: row.date,
        total: row.total,
        completed: Number(row.completed || 0),
      }));
    },

    listAllTodoDates() {
      return listAllTodoDatesStmt.all().map((row) => ({
        date: row.date,
        total: row.total,
        completed: Number(row.completed || 0),
      }));
    },

    getAdminReports({ date, userId } = {}) {
      const siteUsers = listNonAdminUsersStmt.all().map(mapUserRow);
      const targetUsers = userId
        ? siteUsers.filter((u) => u.id === userId)
        : siteUsers;

      return targetUsers.map((u) => {
        const userTodos = (
          date
            ? listTodosByDateStmt.all(u.id, date)
            : listTodosStmt.all(u.id)
        ).map(mapTodoRow);

        const completed = userTodos.filter((t) => t.completed).length;
        return {
          user: u,
          total: userTodos.length,
          completed,
          pending: userTodos.length - completed,
          todos: userTodos,
        };
      });
    },

    createTodo(userId, { todo, description = "", completed = false, todoDate, assignedBy = null }) {
      const dateValue = todoDate || getTodayIsoDate();
      const info = insertTodoStmt.run(
        userId,
        assignedBy,
        todo,
        description,
        completed ? 1 : 0,
        dateValue
      );
      return mapTodoRow(getTodoForUserStmt.get(info.lastInsertRowid, userId));
    },

    updateTodo(userId, id, updates) {
      const existing = getTodoForUserStmt.get(id, userId);
      if (!existing) return null;

      const nextTodo = updates.todo !== undefined ? updates.todo : existing.todo;
      const nextDescription =
        updates.description !== undefined ? updates.description : existing.description;
      const nextCompleted =
        updates.completed !== undefined ? (updates.completed ? 1 : 0) : existing.completed;
      const nextDate = updates.todoDate !== undefined ? updates.todoDate : existing.todo_date;

      updateTodoForUserStmt.run(nextTodo, nextDescription, nextCompleted, nextDate, id, userId);
      return mapTodoRow(getTodoForUserStmt.get(id, userId));
    },

    updateTodoAsAdmin(id, updates) {
      const existing = getTodoByIdStmt.get(id);
      if (!existing) return null;

      const nextTodo = updates.todo !== undefined ? updates.todo : existing.todo;
      const nextDescription =
        updates.description !== undefined ? updates.description : existing.description;
      const nextCompleted =
        updates.completed !== undefined ? (updates.completed ? 1 : 0) : existing.completed;
      const nextDate = updates.todoDate !== undefined ? updates.todoDate : existing.todo_date;

      updateTodoByIdStmt.run(nextTodo, nextDescription, nextCompleted, nextDate, id);
      return mapTodoRow(getTodoByIdStmt.get(id));
    },

    deleteTodo(userId, id) {
      const info = deleteTodoForUserStmt.run(id, userId);
      return info.changes > 0;
    },

    deleteTodoAsAdmin(id) {
      const info = deleteTodoByIdStmt.run(id);
      return info.changes > 0;
    },

    close() {
      db.close();
    },
  };
}
