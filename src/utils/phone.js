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

export function formatIndianMobile(digits) {
  if (!digits) return "Not added";
  return `+91 ${digits}`;
}
