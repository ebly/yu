import express from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { all, get, run, addLog } from "../db.js";
import { ok, fail, nowStr, safeJson } from "../util.js";
import { requireAuth } from "../auth.js";

const router = express.Router();
router.use(requireAuth);

/* ---------- 图片 / 附件管理 ---------- */
router.get("/file/category", (req, res) => {
  const q = req.query;
  const where = q.name ? "WHERE name LIKE ?" : "";
  const params = q.name ? [`%${q.name}%`] : [];
  const rows = all(`SELECT c.*, (SELECT COUNT(*) FROM files f WHERE f.pid = c.id) AS file_count FROM file_categories c ${where} ORDER BY c.id ASC`, params);
  if (q.all == 1 || q.all === "1") {
    return ok(res, [{ id: 0, pid: 0, name: "全部", file_count: get("SELECT COUNT(*) AS c FROM files").c }, ...rows]);
  }
  ok(res, { list: rows, count: rows.length });
});
router.post("/file/category", (req, res) => {
  const { name, id } = req.body || {};
  if (!name) return fail(res, "请填写分类名称");
  if (id) {
    run("UPDATE file_categories SET name = ? WHERE id = ?", [name, Number(id)]);
    return ok(res, { id: Number(id) }, "保存成功");
  }
  const r = run("INSERT INTO file_categories(pid, name, add_time) VALUES(?,?,?)", [0, name, nowStr()]);
  ok(res, { id: r.lastInsertRowid }, "添加成功");
});
router.post("/file/category/delete/:id", (req, res) => {
  run("DELETE FROM file_categories WHERE id = ?", [Number(req.params.id)]);
  ok(res, null, "删除成功");
});

router.get("/file/file", (req, res) => {
  const q = req.query;
  const page = Math.max(1, parseInt(q.page || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit || "15", 10) || 15));
  const where = [];
  const params = [];
  if (q.pid && Number(q.pid) > 0) {
    where.push("pid = ?");
    params.push(Number(q.pid));
  }
  if (q.real_name) {
    where.push("(name LIKE ? OR real_name LIKE ?)");
    params.push(`%${q.real_name}%`, `%${q.real_name}%`);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM files ${w}`, params).c;
  const list = all(`SELECT * FROM files ${w} ORDER BY add_time DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  ok(res, { list, count, page, limit });
});

/* 上传（multipart 字段名 file，可多文件） */
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const d = new Date();
    const dir = path.join(process.env.UPLOAD_DIR || path.resolve("uploads"), String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, "0"));
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase().slice(0, 10);
    cb(null, Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ext);
  },
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

router.post("/upload", upload.array("file", 10), (req, res) => {
  const files = (req.files || []).map((f) => {
    const rel = "/uploads/" + path.relative(process.env.UPLOAD_DIR || path.resolve("uploads"), f.path).split(path.sep).join("/");
    return {
      name: f.originalname,
      url: rel,
      ext: path.extname(f.originalname || "").replace(".", "").toLowerCase() || "file",
      size: f.size,
    };
  });
  if (!files.length) return fail(res, "未收到文件");
  ok(res, files, "上传成功");
});

router.post("/file/createFile", (req, res) => {
  const b = req.body || {};
  const url = b.url || "";
  if (!url) return fail(res, "缺少文件地址");
  const r = run("INSERT INTO files(pid, name, real_name, url, ext, size, add_time) VALUES(?,?,?,?,?,?,?)", [
    Number(b.pid || 1), b.name || "未命名文件", b.real_name || b.name || "file", url, b.ext || "file", Number(b.size || 0), nowStr(),
  ]);
  ok(res, { id: r.lastInsertRowid }, "保存成功");
});
router.post("/file/createFolder", (req, res) => {
  const { name } = req.body || {};
  if (!name) return fail(res, "请填写文件夹名称");
  const r = run("INSERT INTO file_categories(pid, name, add_time) VALUES(?,?,?)", [0, name, nowStr()]);
  ok(res, { id: r.lastInsertRowid }, "创建成功");
});
router.post("/file/delete/:id", (req, res) => {
  run("DELETE FROM files WHERE id = ?", [Number(req.params.id)]);
  ok(res, null, "删除成功");
});
router.post("/file/batch_delete", (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length) return fail(res, "请先选择文件");
  const ph = ids.map(() => "?").join(",");
  const n = run(`DELETE FROM files WHERE id IN (${ph})`, ids).changes;
  ok(res, { deleted: n }, "删除成功");
});
router.post("/file/rename", (req, res) => {
  const { id, name } = req.body || {};
  if (!id || !name) return fail(res, "参数不完整");
  run("UPDATE files SET name = ? WHERE id = ?", [name, Number(id)]);
  ok(res, null, "重命名成功");
});
router.get("/file/opendir", (req, res) => {
  ok(res, all("SELECT * FROM file_categories ORDER BY id ASC"));
});
router.post("/file/mark", (req, res) => ok(res, null));

export default router;
