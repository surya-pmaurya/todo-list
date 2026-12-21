import crypto from "node:crypto";

export const SESSION_COOKIE_NAME = "todo_session";
export const SESSION_TTL_DAYS = 30;

export const CONSTRUCTION_SITE_ROLES = [
  "Operator",
  "Supervisor",
  "Engineer",
  "Site Engineer",
  "Foreman",
  "Safety Officer",
  "Surveyor",
  "Storekeeper",
  "Technician",
  "Electrician",
  "Helper",
];

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const parts = String(storedHash || "").split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHex, "hex");
  if (derivedBuffer.length !== originalBuffer.length) return false;

  return crypto.timingSafeEqual(derivedBuffer, originalBuffer);
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(value);
    }
  }
  return cookies;
}

export function isValidIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getTodayIsoDate() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Validates and normalizes an Indian mobile number (10 digits starting with 6-9).
 * Accepts optional +91, 91, or leading 0 prefixes and returns the 10-digit string or null.
 */
export function normalizeIndianMobile(raw) {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  let cleaned = String(raw).trim().replace(/[\s()-]/g, "");
  if (cleaned.startsWith("+91")) {
    cleaned = cleaned.slice(3);
  } else if (cleaned.startsWith("91") && cleaned.length === 12) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.startsWith("0") && cleaned.length === 11) {
    cleaned = cleaned.slice(1);
  }
  return /^[6-9]\d{9}$/.test(cleaned) ? cleaned : null;
}

export function isValidPhotoDataUrl(value) {
  if (value === "") return true;
  if (typeof value !== "string" || value.length > 600_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value);
}
