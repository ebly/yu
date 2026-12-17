import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, "..");
export const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(ROOT, "uploads");

export const JWT_SECRET = process.env.JWT_SECRET || "ekadmin-clone-dev-secret-change-me";
export const JWT_TTL = Number(process.env.JWT_TTL || 7 * 24 * 3600); // seconds

/** 统一成功响应 */
export function ok(res, data = null, msg = "success") {
  return res.json({ status: 200, msg, data });
}
/** 统一失败响应 */
export function fail(res, msg = "error", status = 400, data = null) {
  return res.json({ status, msg, data });
}

export function nowStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
export function todayStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function paginate(query, defaultLimit = 15) {
  const page = Math.max(1, parseInt(query.page || query.pg || "1", 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(query.limit || query.lt || String(defaultLimit), 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export function randomStr(len = 12) {
  return crypto.randomBytes(Math.ceil(len / 2)).toString("hex").slice(0, len);
}

export function hashPassword(password, salt = randomStr(16)) {
  const hash = crypto.scryptSync(String(password), salt, 32).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password, salt, hash) {
  const h = crypto.scryptSync(String(password), salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(h, "hex"), Buffer.from(hash, "hex"));
}

/* ---------------- 轻量 JWT (HS256) ---------------- */
const b64u = (buf) => Buffer.from(buf).toString("base64url");
export function signToken(payload, ttl = JWT_TTL) {
  const header = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const iat = Math.floor(Date.now() / 1000);
  const body = b64u(JSON.stringify({ ...payload, iat, exp: iat + ttl }));
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}
export function verifyToken(token) {
  try {
    const [h, b, s] = String(token || "").split(".");
    if (!h || !b || !s) return null;
    const expect = crypto.createHmac("sha256", JWT_SECRET).update(`${h}.${b}`).digest("base64url");
    if (expect.length !== s.length || !crypto.timingSafeEqual(Buffer.from(expect), Buffer.from(s))) return null;
    const payload = JSON.parse(Buffer.from(b, "base64url").toString("utf8"));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
export function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
export function safeJson(str, fallback = null) {
  if (str == null) return fallback;
  if (typeof str !== "string") return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}
export function toFloat(v, d = 0) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : d;
}
export function parseTimeParam(range, defaultDays = 7) {
  // range format: "2026/12/17-2026/12/17" or "2026-12-17 ~ 2026-12-17"
  const out = { start: null, end: null };
  const parts = String(range || "").split(/[-~至]/).map((s) => s.trim()).filter(Boolean);
  const parse = (s) => {
    const m = String(s).match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (!m) return null;
    return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  };
  if (parts.length >= 2) {
    out.start = parse(parts[0]);
    out.end = parse(parts[1]);
  } else if (parts.length === 1) {
    out.start = out.end = parse(parts[0]);
  }
  if (!out.start || !out.end) {
    const end = new Date();
    const start = new Date(Date.now() - (defaultDays - 1) * 86400000);
    out.start = todayStr(start);
    out.end = todayStr(end);
  }
  return out;
}
