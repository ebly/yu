import { get } from "./db.js";
import { verifyToken, parseCookies } from "./util.js";

/** 从请求中提取 token：优先 Authori-zation 头（与原系统一致），兼容 Authorization 与 cookie */
export function extractToken(req) {
  const h = req.headers["authori-zation"] || req.headers["authorization"] || "";
  if (h) {
    const m = String(h).match(/^Bearer\s+(.+)$/i);
    if (m) return m[1].trim();
    if (String(h).split(".").length === 3) return String(h).trim();
  }
  const cookies = parseCookies(req);
  return cookies.token || "";
}

export function currentUser(req) {
  const payload = verifyToken(extractToken(req));
  if (!payload || !payload.id) return null;
  const user = get("SELECT id, account, nickname, avatar, email, level, created_at FROM users WHERE id = ?", [payload.id]);
  return user || null;
}

export function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) {
    return res.json({
      status: 110003,
      msg: "登录已过期,请重新登录",
      data: { message: "登录已过期,请重新登录" },
    });
  }
  req.user = user;
  next();
}
