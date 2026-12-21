import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import {
  CONSTRUCTION_SITE_ROLES,
  SESSION_COOKIE_NAME,
  SESSION_TTL_DAYS,
  getTodayIsoDate,
  isValidIsoDate,
  isValidPhotoDataUrl,
  normalizeIndianMobile,
  parseCookies,
} from "./auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DIST_DIR = path.resolve(__dirname, "../dist");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_REGISTRATION_ROLES = new Set(CONSTRUCTION_SITE_ROLES);

function parseId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }
  return id;
}

function getCookieOptions(req, hasCustomCors) {
  const isCrossSiteHttps = Boolean(hasCustomCors && req.secure);
  return {
    httpOnly: true,
    sameSite: isCrossSiteHttps ? "none" : "lax",
    secure: Boolean(req.secure),
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

function extractSessionToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function parseCreateUserBody(body) {
  const { name, email, password, mobile, siteRole } = body ?? {};

  if (typeof name !== "string" || name.trim().length < 2) {
    return { error: "Name must be at least 2 characters." };
  }
  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    return { error: "Please enter a valid email address." };
  }
  const normalizedMobile = normalizeIndianMobile(mobile);
  if (!normalizedMobile) {
    return {
      error: "Please enter a valid 10-digit Indian mobile number (starting with 6-9).",
    };
  }
  if (typeof password !== "string" || password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const chosenRole = typeof siteRole === "string" ? siteRole.trim() : "Site Engineer";
  if (!ALLOWED_REGISTRATION_ROLES.has(chosenRole)) {
    return { error: "Please select a valid construction site role." };
  }

  return {
    data: {
      name,
      email,
      password,
      mobile: normalizedMobile,
      siteRole: chosenRole,
    },
  };
}

function parseCreateTodoBody(body) {
  const rawTodo = body?.todo;
  const rawDescription = body?.description;
  const completed = body?.completed;
  const todoDate = body?.todoDate;

  if (typeof rawTodo !== "string" || rawTodo.trim().length === 0) {
    return { error: "Todo text is required." };
  }
  if (rawDescription !== undefined && typeof rawDescription !== "string") {
    return { error: "Description must be a string." };
  }
  if (completed !== undefined && typeof completed !== "boolean") {
    return { error: "completed must be a boolean." };
  }
  if (todoDate !== undefined && !isValidIsoDate(todoDate)) {
    return { error: "Invalid todoDate format. Use YYYY-MM-DD." };
  }

  return {
    data: {
      todo: rawTodo.trim(),
      description: typeof rawDescription === "string" ? rawDescription.trim() : "",
      completed: Boolean(completed),
      todoDate: todoDate || getTodayIsoDate(),
    },
  };
}

function parseUpdateTodoBody(body) {
  const { todo, description, completed, todoDate } = body ?? {};
  const updates = {};

  if (todo !== undefined) {
    if (typeof todo !== "string" || todo.trim().length === 0) {
      return { error: "Todo text cannot be empty." };
    }
    updates.todo = todo.trim();
  }
  if (description !== undefined) {
    if (typeof description !== "string") {
      return { error: "Description must be a string." };
    }
    updates.description = description.trim();
  }
  if (completed !== undefined) {
    if (typeof completed !== "boolean") {
      return { error: "completed must be a boolean." };
    }
    updates.completed = completed;
  }
  if (todoDate !== undefined) {
    if (!isValidIsoDate(todoDate)) {
      return { error: "Invalid todoDate format. Use YYYY-MM-DD." };
    }
    updates.todoDate = todoDate;
  }
  if (Object.keys(updates).length === 0) {
    return { error: "Provide at least one field to update." };
  }

  return { updates };
}

/**
 * Builds the Express application wired to the provided SQLite database.
 */
export function createApp(db, options = {}) {
  const app = express();
  const distDir = options.distDir ?? DEFAULT_DIST_DIR;

  app.set("trust proxy", 1);

  const corsOrigin = process.env.CORS_ORIGIN;
  if (corsOrigin) {
    app.use(
      cors({
        origin: corsOrigin.split(",").map((s) => s.trim()),
        credentials: true,
      })
    );
  }
  app.use(express.json({ limit: "2mb" }));

  function requireAuth(req, res, next) {
    const token = extractSessionToken(req);
    const user = db.getUserBySessionToken(token);
    if (!user) {
      return res.status(401).json({ error: "Please log in to continue." });
    }
    req.user = user;
    req.sessionToken = token;
    return next();
  }

  function requireAdmin(req, res, next) {
    if (!req.user || req.user.accountType !== "admin") {
      return res.status(403).json({ error: "Admin access required." });
    }
    return next();
  }

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", database: "sqlite" });
  });

  app.get("/api/roles", (_req, res) => {
    res.json({ roles: db.listSiteRoles() });
  });

  // Auth routes
  app.post("/api/auth/register", (req, res) => {
    const parsed = parseCreateUserBody(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const result = db.createUser(parsed.data);
    if (result.error === "EMAIL_EXISTS") {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const token = db.createSession(result.user.id);
    res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions(req, corsOrigin));
    return res.status(201).json({ user: result.user });
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = db.authenticateUser({ email, password });
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = db.createSession(user.id);
    res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions(req, corsOrigin));
    return res.json({ user });
  });

  app.post("/api/auth/logout", (req, res) => {
    const token = extractSessionToken(req);
    if (token) {
      db.deleteSession(token);
    }
    const opts = getCookieOptions(req, corsOrigin);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: opts.httpOnly,
      sameSite: opts.sameSite,
      secure: opts.secure,
      path: opts.path,
    });
    return res.json({ ok: true });
  });

  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  app.patch("/api/auth/me", requireAuth, (req, res) => {
    const { name, mobile, photoUrl } = req.body ?? {};
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) {
        return res.status(400).json({ error: "Name must be at least 2 characters." });
      }
      updates.name = name.trim();
    }

    if (mobile !== undefined) {
      const normalizedMobile = normalizeIndianMobile(mobile);
      if (!normalizedMobile) {
        return res.status(400).json({
          error: "Please enter a valid 10-digit Indian mobile number (starting with 6-9).",
        });
      }
      updates.mobile = normalizedMobile;
    }

    if (photoUrl !== undefined) {
      if (!isValidPhotoDataUrl(photoUrl)) {
        return res.status(400).json({
          error: "Profile photo must be a valid image under 450 KB.",
        });
      }
      updates.photoUrl = photoUrl;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "Provide at least one profile field to update." });
    }

    const updatedUser = db.updateUserProfile(req.user.id, updates);
    return res.json({ user: updatedUser });
  });

  app.delete("/api/auth/me", requireAuth, (req, res) => {
    db.deleteUser(req.user.id);
    const opts = getCookieOptions(req, corsOrigin);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: opts.httpOnly,
      sameSite: opts.sameSite,
      secure: opts.secure,
      path: opts.path,
    });
    return res.json({ deleted: true });
  });

  // Protected Todo routes (scoped strictly to logged-in user)
  app.get("/api/todos", requireAuth, (req, res) => {
    const { date } = req.query;
    if (date !== undefined) {
      if (!isValidIsoDate(String(date))) {
        return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD." });
      }
      return res.json({ todos: db.listTodos(req.user.id, String(date)) });
    }
    return res.json({ todos: db.listTodos(req.user.id) });
  });

  app.get("/api/todos/dates", requireAuth, (req, res) => {
    const dates = db.listTodoDates(req.user.id);
    res.json({ dates });
  });

  app.post("/api/todos", requireAuth, (req, res) => {
    const parsed = parseCreateTodoBody(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const created = db.createTodo(req.user.id, parsed.data);
    return res.status(201).json({ todo: created });
  });

  function handleUserUpdate(req, res) {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "Invalid todo id." });
    }

    const parsed = parseUpdateTodoBody(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const updated = db.updateTodo(req.user.id, id, parsed.updates);
    if (!updated) {
      return res.status(404).json({ error: "Todo not found." });
    }

    return res.json({ todo: updated });
  }

  app.patch("/api/todos/:id", requireAuth, handleUserUpdate);
  app.put("/api/todos/:id", requireAuth, handleUserUpdate);

  app.delete("/api/todos/:id", requireAuth, (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "Invalid todo id." });
    }

    const deleted = db.deleteTodo(req.user.id, id);
    if (!deleted) {
      return res.status(404).json({ error: "Todo not found." });
    }

    return res.json({ deleted: true, id });
  });

  // Admin routes (only accessible when accountType === 'admin'; other admins are never exposed)
  app.get("/api/admin/users", requireAuth, requireAdmin, (_req, res) => {
    const users = db.listUsers();
    res.json({ users });
  });

  app.post("/api/admin/users", requireAuth, requireAdmin, (req, res) => {
    const parsed = parseCreateUserBody(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const result = db.createUser(parsed.data);
    if (result.error === "EMAIL_EXISTS") {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    return res.status(201).json({ user: result.user });
  });

  app.delete("/api/admin/users/:id", requireAuth, requireAdmin, (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "Invalid user id." });
    }

    const targetUser = db.getUserById(id);
    if (!targetUser) {
      return res.status(404).json({ error: "User not found." });
    }

    if (targetUser.accountType === "admin") {
      return res.status(403).json({ error: "Cannot delete an admin account." });
    }

    db.deleteUser(id);
    return res.json({ deleted: true, id });
  });

  app.get("/api/admin/dates", requireAuth, requireAdmin, (_req, res) => {
    const dates = db.listAllTodoDates();
    res.json({ dates });
  });

  app.get("/api/admin/reports", requireAuth, requireAdmin, (req, res) => {
    const { date, userId } = req.query;

    let parsedDate;
    if (date !== undefined && String(date) !== "" && String(date) !== "all") {
      if (!isValidIsoDate(String(date))) {
        return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD." });
      }
      parsedDate = String(date);
    }

    let parsedUserId;
    if (userId !== undefined && String(userId) !== "" && String(userId) !== "all") {
      parsedUserId = parseId(userId);
      if (!parsedUserId) {
        return res.status(400).json({ error: "Invalid userId." });
      }
    }

    const reports = db.getAdminReports({ date: parsedDate, userId: parsedUserId });
    return res.json({ reports });
  });

  app.post("/api/admin/tasks", requireAuth, requireAdmin, (req, res) => {
    const targetUserId = parseId(req.body?.userId);
    if (!targetUserId) {
      return res.status(400).json({ error: "Please select a valid user." });
    }

    const targetUser = db.getUserById(targetUserId);
    if (!targetUser) {
      return res.status(404).json({ error: "Target user not found." });
    }
    if (targetUser.accountType === "admin") {
      return res.status(403).json({ error: "Cannot assign tasks to admin accounts." });
    }

    const parsed = parseCreateTodoBody(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const created = db.createTodo(targetUserId, {
      ...parsed.data,
      assignedBy: req.user.id,
    });
    return res.status(201).json({ todo: created });
  });

  app.patch("/api/admin/todos/:id", requireAuth, requireAdmin, (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "Invalid todo id." });
    }

    const parsed = parseUpdateTodoBody(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const existingTodo = db.getTodoById(id);
    if (!existingTodo) {
      return res.status(404).json({ error: "Todo not found." });
    }
    const owner = db.getUserById(existingTodo.userId);
    if (owner?.accountType === "admin") {
      return res.status(403).json({ error: "Cannot modify an admin account's tasks." });
    }

    const updated = db.updateTodoAsAdmin(id, parsed.updates);
    return res.json({ todo: updated });
  });

  app.delete("/api/admin/todos/:id", requireAuth, requireAdmin, (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "Invalid todo id." });
    }

    const existingTodo = db.getTodoById(id);
    if (!existingTodo) {
      return res.status(404).json({ error: "Todo not found." });
    }
    const owner = db.getUserById(existingTodo.userId);
    if (owner?.accountType === "admin") {
      return res.status(403).json({ error: "Cannot delete an admin account's tasks." });
    }

    db.deleteTodoAsAdmin(id);
    return res.json({ deleted: true, id });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api")) {
        return next();
      }
      return res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
    console.error(err);
    return res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
