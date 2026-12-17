import express from "express";
import { all, get, run, getSetting, setSetting, addLog } from "../db.js";
import { ok, fail, signToken, JWT_TTL, verifyPassword, hashPassword, nowStr } from "../util.js";
import { requireAuth, currentUser } from "../auth.js";

const router = express.Router();

/* 登录：POST /adminapi/login  { account, password } */
router.post("/login", (req, res) => {
  const { account, password } = req.body || {};
  if (!account || !password) return fail(res, "请输入账号和密码", 400);
  const user = get("SELECT * FROM users WHERE account = ?", [String(account).trim()]);
  if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
    return fail(res, "账号或密码错误", 400);
  }
  const token = signToken({ id: user.id, account: user.account, type: "admin" }, JWT_TTL);
  const expires = Math.floor(Date.now() / 1000) + JWT_TTL;
  addLog("账号登录", `管理员 ${user.account} 登录系统`, "info", user.account);
  return ok(
    res,
    {
      token,
      expires_time: expires,
      user: {
        id: user.id,
        account: user.account,
        real_name: user.nickname || user.account,
        head_pic: user.avatar || "",
        email: user.email || "",
        level: user.level,
      },
    },
    "登录成功"
  );
});

/* 当前登录用户信息 */
router.get("/user/info", requireAuth, (req, res) => {
  const u = req.user;
  const isAdmin = u.level >= 1;
  const site = { ...getSetting("site", {}) };
  if (isAdmin) site.version = "管理员版";
  return ok(res, {
    userInfo: {
      id: u.id,
      account: u.account,
      head_pic: u.avatar || "",
      level: u.level,
      is_admin: isAdmin ? 1 : 0,
      real_name: u.nickname || u.account,
      email: u.email || "",
    },
    site,
  });
});

/* 修改密码 */
router.post("/user/password", requireAuth, (req, res) => {
  const { old_password, new_password, confirm_password } = req.body || {};
  if (!old_password || !new_password) return fail(res, "参数不完整");
  if (String(new_password).length < 6) return fail(res, "新密码不能少于 6 位");
  if (confirm_password != null && confirm_password !== new_password) return fail(res, "两次输入的密码不一致");
  const user = get("SELECT * FROM users WHERE id = ?", [req.user.id]);
  if (!verifyPassword(old_password, user.password_salt, user.password_hash)) return fail(res, "原密码错误");
  const { salt, hash } = hashPassword(new_password);
  run("UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?", [salt, hash, user.id]);
  addLog("修改密码", `管理员 ${user.account} 修改了登录密码`, "info", user.account);
  return ok(res, null, "密码修改成功");
});

/* GET /adminapi/auth 授权状态（复刻原接口字段） */
router.get("/auth", requireAuth, (req, res) => {
  ok(res, { status: 1, copyright: "", authCode: "", day: 0, force_reminder: 0 });
});

/* WebSocket 地址 */
router.get("/get_workerman_url", (req, res) => {
  const proto = req.headers["x-forwarded-proto"] === "https" || req.protocol === "https" ? "wss" : "ws";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  ok(res, { admin: `${proto}://${host}/notice`, chat: `${proto}://${host}/msg` });
});

/* 站点/版本信息 */
router.get("/setting/admin/yudianinfo", requireAuth, (req, res) => {
  const info = getSetting("yudianinfo", {});
  const site = getSetting("site", {});
  const isAdmin = req.user.level >= 1;
  ok(res, {
    ...info,
    is_admin: isAdmin ? 1 : 0,
    grade: isAdmin ? 1 : info.grade || 0,
    grade_text: isAdmin ? "管理员版" : info.grade ? "赞助版" : "免费版",
    site_title: site.title,
    site_version: isAdmin ? "管理员版" : site.version,
  });
});

/* 系统弹窗、客服信息 */
router.get("/system/popup_content", requireAuth, (req, res) => {
  ok(res, getSetting("popup_content", { title: "系统提示", content: "", forceReminder: false }));
});
router.get("/system/contact_info", requireAuth, (req, res) => {
  ok(res, getSetting("contact_info", {}));
});

/* 首页 banner */
router.get("/home/banner", requireAuth, (req, res) => {
  ok(res, all("SELECT * FROM banners WHERE enabled = 1 ORDER BY sort ASC, id ASC"));
});

/* 系统公告 */
router.get("/home/notification", requireAuth, (req, res) => {
  const list = all("SELECT id, title, content, level, is_top AS isTop, is_read, create_time FROM notifications ORDER BY is_top DESC, create_time DESC");
  ok(res, list);
});
router.post("/home/notification/read/:id", requireAuth, (req, res) => {
  run("UPDATE notifications SET is_read = 1 WHERE id = ?", [req.params.id]);
  ok(res, null);
});
router.post("/home/notification/read_all", requireAuth, (req, res) => {
  run("UPDATE notifications SET is_read = 1");
  ok(res, null);
});
router.get("/home/notification/unread_count", requireAuth, (req, res) => {
  const r = get("SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0");
  ok(res, { count: r.c });
});

/* 系统提示弹窗“不再显示” */
router.post("/system/popup_content/dismiss", requireAuth, (req, res) => {
  const p = getSetting("popup_content", {});
  p.forceReminder = false;
  setSetting("popup_content", p);
  ok(res, null);
});

/* 仪表盘快捷入口统计（供首页卡片展示） */
router.get("/home/summary", requireAuth, (req, res) => {
  const count = (sql, p = []) => get(sql, p).c;
  const today = new Date().toISOString().slice(0, 10);
  ok(res, {
    products: count("SELECT COUNT(*) AS c FROM products"),
    on_sale: count("SELECT COUNT(*) AS c FROM products WHERE item_status = 1"),
    orders: count("SELECT COUNT(*) AS c FROM orders"),
    orders_today: count("SELECT COUNT(*) AS c FROM orders WHERE date(create_time) = ?", [today]),
    pending_ship: count("SELECT COUNT(*) AS c FROM orders WHERE order_status = 2"),
    shops: count("SELECT COUNT(*) AS c FROM shops"),
    cards: count("SELECT COUNT(*) AS c FROM card_cdks"),
    cards_unused: count("SELECT COUNT(*) AS c FROM card_cdks WHERE status = 0"),
    posts: count("SELECT COUNT(*) AS c FROM community_posts"),
    replies: count("SELECT COUNT(*) AS c FROM storereplies WHERE status = 1"),
  });
});

export default router;
