import express from "express";
import cors from "cors";
import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import { WebSocketServer } from "ws";
import { ROOT, UPLOAD_DIR, ok, fail } from "./util.js";
import { run } from "./db.js";

import systemRoutes from "./routes/system.js";
import shopRoutes from "./routes/shop.js";
import productRoutes from "./routes/product.js";
import orderRoutes from "./routes/order.js";
import cardRoutes from "./routes/card.js";
import statisticRoutes from "./routes/statistic.js";
import configRoutes from "./routes/config.js";
import communityRoutes from "./routes/community.js";
import fileRoutes from "./routes/file.js";

const PORT = Number(process.env.PORT || 3000);
const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true, limit: "5mb" }));

// 简单请求日志
app.use((req, res, next) => {
  if (req.path.startsWith("/adminapi")) {
    const start = Date.now();
    res.on("finish", () => {
      if (process.env.QUIET !== "1") console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} ${Date.now() - start}ms`);
    });
  }
  next();
});

// 上传文件静态服务
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d" }));

// ============ API 路由（全部挂在 /adminapi 下，与原系统一致） ============
app.use("/adminapi", systemRoutes);
app.use("/adminapi", shopRoutes);
app.use("/adminapi", productRoutes);
app.use("/adminapi", orderRoutes);
app.use("/adminapi", cardRoutes);
app.use("/adminapi", statisticRoutes);
app.use("/adminapi", configRoutes);
app.use("/adminapi", communityRoutes);
app.use("/adminapi", fileRoutes);

// API 404
app.use("/adminapi", (req, res) => fail(res, `接口不存在: ${req.method} ${req.originalUrl}`, 404));

// 健康检查
app.get("/healthz", (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

// ============ 前端静态资源（web/dist 构建产物），挂在 /ekadmin 与根路径 ============
const dist = path.resolve(ROOT, "..", "web", "dist");
if (fs.existsSync(dist)) {
  app.use("/ekadmin", express.static(dist, { index: false, maxAge: "1h" }));
  app.use(express.static(dist, { index: false }));
  const sendIndex = (req, res) => res.sendFile(path.join(dist, "index.html"));
  app.get(["/", "/ekadmin", "/ekadmin/*", "/login"], sendIndex);
} else {
  app.get(["/", "/ekadmin", "/ekadmin/*"], (req, res) => {
    res.type("html").send(`<h3>前端尚未构建</h3><p>请先在 web 目录执行 <code>npm install && npm run build</code>，或使用 <code>npm run dev</code> 启动开发服务器。</p>`);
  });
}

// 统一错误处理
app.use((err, req, res, next) => {
  console.error("[error]", err);
  if (res.headersSent) return next(err);
  if (err && err.code === "LIMIT_FILE_SIZE") return fail(res, "文件过大（最大 20MB）", 413);
  res.status(500).json({ status: 500, msg: err.message || "服务器内部错误", data: null });
});

const server = http.createServer(app);

// ============ WebSocket（对应原系统的 /notice 与 /msg 两个 workerman 通道） ============
function mountWs(pathname, label) {
  const wss = new WebSocketServer({ noServer: true });
  wss.on("connection", (ws) => {
    ws.send(JSON.stringify({ type: "welcome", channel: label, time: Date.now() }));
    ws.on("message", (raw) => {
      let msg = null;
      try { msg = JSON.parse(String(raw)); } catch { msg = { type: "echo", data: String(raw) }; }
      if (msg && msg.type === "ping") return ws.send(JSON.stringify({ type: "pong", time: Date.now() }));
      ws.send(JSON.stringify({ type: "ack", received: msg, time: Date.now() }));
    });
  });
  return wss;
}
const wsNotice = mountWs("/notice", "notice");
const wsMsg = mountWs("/msg", "msg");
server.on("upgrade", (req, socket, head) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const wss = pathname === "/notice" ? wsNotice : pathname === "/msg" ? wsMsg : null;
  if (!wss) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
});

server.listen(PORT, () => {
  console.log(`[ekadmin-clone] server listening on http://localhost:${PORT}`);
  console.log(`[ekadmin-clone] admin page: http://localhost:${PORT}/ekadmin/index`);
  console.log(`[ekadmin-clone] default account: admin / 123456`);
});
