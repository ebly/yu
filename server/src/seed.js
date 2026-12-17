import { db, run, get, setSetting } from "./db.js";
import { hashPassword, nowStr } from "./util.js";

/* 可复现的伪随机数，保证每次 seed 数据一致 */
let seedState = 20261217;
function rnd() {
  seedState = (seedState * 1103515245 + 12345) & 0x7fffffff;
  return seedState / 0x7fffffff;
}
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const ri = (min, max) => Math.floor(rnd() * (max - min + 1)) + min;

function fmt(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
function dateStr(d) {
  return fmt(d).slice(0, 10);
}
function daysAgo(n, h = 12, m = 0) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(h, m, ri(0, 59), 0);
  return d;
}

console.log("Seeding database ...");

db.exec(`
DELETE FROM users; DELETE FROM banners; DELETE FROM notifications; DELETE FROM shops;
DELETE FROM categories; DELETE FROM products; DELETE FROM product_drafts; DELETE FROM collect_runs;
DELETE FROM orders; DELETE FROM rates; DELETE FROM card_types; DELETE FROM card_cdks;
DELETE FROM storereplies; DELETE FROM ai_reply_configs; DELETE FROM ai_keywords;
DELETE FROM message_templates; DELETE FROM blacklist; DELETE FROM operation_logs;
DELETE FROM notify_items; DELETE FROM vip_benefits; DELETE FROM pay_logs;
DELETE FROM file_categories; DELETE FROM files; DELETE FROM community_categories;
DELETE FROM community_posts; DELETE FROM community_comments; DELETE FROM community_notices;
DELETE FROM settings;
DELETE FROM sqlite_sequence;
`);

/* ---------- 管理员 ---------- */
const { salt, hash } = hashPassword("123456");
run(
  "INSERT INTO users(account, password_hash, password_salt, nickname, avatar, email, level, created_at) VALUES(?,?,?,?,?,?,?,?)",
  ["admin", hash, salt, "管理员", "", "admin@example.com", 1, nowStr()]
);

/* ---------- 设置 ---------- */
setSetting("site", {
  title: "鱼店助手 · 自建版",
  version: "管理员版",
  copyright: "",
  icp: "",
});
setSetting("yudianinfo", {
  grade: 1,
  bind_store: null,
  time: "0",
  email: "admin@example.com",
  benefits_time: "永久有效",
  privacy_agreement: "本系统为自建演示环境，所有数据均为示例数据，仅用于功能演示。",
});
setSetting("popup_content", {
  title: "系统提示",
  content: "欢迎使用鱼店助手自建版，如遇问题请查看部署文档或联系管理员。",
  forceReminder: false,
  is_notification_popup: false,
});
setSetting("contact_info", {
  qqService: "1000000000",
  qqServiceNote: "QQ 客服（示例）",
  qqGroup: "1000000001",
  qqGroupNote: "用户交流群（示例）",
  qqGroupUrl: "",
  onlineServiceUrl: "",
});
setSetting("notify_bind", { channel: "wechat", bound: 1, account: "管理员微信（演示）", bound_at: daysAgo(30, 10, 0).toISOString().slice(0, 19).replace("T", " ") });
setSetting("reply_config", {
  auto_reply_enabled: 0,
  reply_delay: 1,
  max_per_day: 200,
  no_match_reply: 0,
  no_match_content: "亲，客服暂时忙碌，请稍候，我们会尽快回复您~",
  night_mode: 0,
  night_start: "23:00",
  night_end: "08:00",
  split_long_reply: 1,
  random_delay: 1,
  image_first: 0,
  sign_name: "",
});
setSetting("yudian_config", {
  automatic_reply: 0,
  automatic_shipping: 1,
  free_reply: 1,
  auto_rate: 0,
  auto_onshelf: 1,
  auto_offline: 0,
  auto_pin: 0,
  auto_update_price: 0,
  auto_refresh: 1,
  ship_message: 0,
  receive_message: 0,
  refund_message: 0,
  auto_flower: 0,
  coupon_gift: 0,
  new_order_notify: 1,
  sound_notify: 0,
  voice_type: "default",
});

/* ---------- 首页轮播与公告 ---------- */
run("INSERT INTO banners(title, image, link, sort) VALUES(?,?,?,?)", ["欢迎使用鱼店助手", "", "", 1]);
run("INSERT INTO notifications(title, content, level, is_top, is_read, create_time) VALUES(?,?,?,?,?,?)", [
  "更新提示",
  "【功能更新】\n1. 商品管理支持批量上架、下架与批量删除；\n2. 订单管理支持展开查看买家信息与一键发货；\n3. 新增商品统计、订单统计图表；\n4. 优化后台整体加载速度。",
  "update",
  0,
  0,
  fmt(daysAgo(1, 21, 9)),
]);
run("INSERT INTO notifications(title, content, level, is_top, is_read, create_time) VALUES(?,?,?,?,?,?)", [
  "安全提示",
  "请定期修改登录密码，不要将账号密码泄露给他人，避免造成不必要的损失。",
  "danger",
  0,
  0,
  fmt(daysAgo(5, 10, 0)),
]);
run("INSERT INTO notifications(title, content, level, is_top, is_read, create_time) VALUES(?,?,?,?,?,?)", [
  "欢迎使用本系统",
  "感谢选择本系统。你可以在这里管理店铺、商品、订单与卡券，配置自动回复与通知，查看经营数据统计。",
  "info",
  1,
  0,
  fmt(daysAgo(10, 9, 30)),
]);

/* ---------- 分类 ---------- */
const cats = ["其他闲置", "游戏账号", "学习资料", "影视会员", "软件工具", "生活服务", "卡券权益"];
cats.forEach((name, i) => run("INSERT INTO categories(pid, name, sort) VALUES(?,?,?)", [0, name, i + 1]));

/* ---------- 店铺 ---------- */
const shops = [
  { name: "小渔杂货铺", zhanghu: "xy_demo_001", head: "", tey: 1, status: 0, grade: 0, fish: "L3", punish: 100, show: 1 },
  { name: "星河资源社", zhanghu: "xy_demo_002", head: "", tey: 0, status: 0, grade: 0, fish: "L2", punish: 100, show: 1 },
];
for (const s of shops) {
  run(
    "INSERT INTO shops(name, zhanghu, head_pic, tey, status, up_time, grade, fish_shop, violation, total_point_punish, is_show, sort) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
    [s.name, s.zhanghu, s.head, s.tey, s.status, fmt(daysAgo(ri(0, 3), 21, 10)), s.grade, s.fish, "[]", s.punish, s.show, 0]
  );
}

/* ---------- 商品 ---------- */
const titlePool = [
  ["英语口语学习资料 零基础到流利表达 高清双语完整版", "学习资料", 2.5],
  ["PS 设计素材合集 2026 新版 笔刷+模板+字体", "软件工具", 3.8],
  ["考研数学全程班笔记 手写高清扫描版", "学习资料", 4.2],
  ["热门影视会员月卡 自动发货 秒到账", "影视会员", 12.0],
  ["经典单机游戏合集 免安装 即点即玩", "游戏账号", 5.5],
  ["办公表格模板 1000 套 Excel 财务人事行政通用", "学习资料", 1.99],
  ["视频剪辑调色预设包 一键出片", "软件工具", 6.6],
  ["Python 入门到实战 视频教程 + 源码课件", "学习资料", 3.2],
  ["咖啡馆代下单券 全国通用 到店核销", "生活服务", 8.8],
  ["视频平台会员兑换码 7 天体验", "卡券权益", 6.0],
  ["儿童绘本电子版 300 册 PDF 高清", "学习资料", 2.8],
  ["PPT 答辩模板 毕业设计开题汇报通用", "学习资料", 1.5],
  ["游戏点券代充 100 面值 官方渠道", "游戏账号", 95.0],
  ["简历模板 + 面试题库 应届生求职必备", "学习资料", 2.0],
  ["手机摄影构图教程 30 节完整版", "学习资料", 3.5],
  ["云盘扩容邀请码 10T 空间", "卡券权益", 4.5],
  ["机械键盘键帽定制配色方案", "其他闲置", 15.0],
  ["二手考研英语真题册 近十年 九成新", "其他闲置", 9.9],
  ["AI 绘画提示词手册 中英对照", "学习资料", 2.6],
  ["小程序开发实战课 附完整项目源码", "学习资料", 7.8],
  ["手工编织材料包 初学者套装", "其他闲置", 18.0],
  ["影视解说文案素材库 持续更新", "学习资料", 4.0],
  ["音乐会员季卡 官方直充", "影视会员", 33.0],
  ["电子书合集 经管励志 200 本 EPUB", "学习资料", 2.2],
  ["函数公式速查表 财务专用挂图电子版", "学习资料", 0.99],
  ["网盘转存工具 月卡 使用教程", "软件工具", 5.0],
  ["考试押题密卷 最新版 考前冲刺", "学习资料", 6.5],
  ["智能家居安装调试服务 上门一次", "生活服务", 60.0],
  ["二手便携显示器 15.6 寸 1080P", "其他闲置", 260.0],
  ["电影票代金券 双人套餐", "卡券权益", 19.9],
  ["日语五十音入门音频课", "学习资料", 1.8],
  ["年度 VIP 会员 12 个月 官方兑换", "影视会员", 88.0],
  ["3D 打印模型图纸包 机甲系列", "软件工具", 8.0],
  ["家政保洁 2 小时体验券", "生活服务", 39.0],
  ["烘焙配方教程 100 款家庭版", "学习资料", 2.9],
  ["游戏陪玩体验单 1 小时", "生活服务", 25.0],
];

const catIdByName = {};
cats.forEach((n, i) => (catIdByName[n] = i + 1));

let productSeq = 0;
for (const [title, cat, price] of titlePool) {
  productSeq++;
  const goodsId = String(1000000000000 + productSeq * 137 + ri(100, 999));
  const nick = pick(shops).zhanghu;
  const isSoldOut = productSeq % 11 === 0 ? 4 : 0;
  const statusRoll = rnd();
  const itemStatus = isSoldOut ? 4 : statusRoll < 0.1 ? 2 : statusRoll < 0.16 ? 0 : 1; // 0 定时上架
  const isCfg = productSeq % 3 !== 0 ? 1 : 0;
  const created = daysAgo(ri(1, 45), ri(8, 22), ri(0, 59));
  const updated = daysAgo(ri(0, 1), ri(8, 22), ri(0, 59));
  run(
    `INSERT INTO products(goods_id, nick_id, title, description, pic_url, pics, price, max_price, category_id, category_name, item_status, is_show, is_config_ship, sellingxin, exposure_num, browse_count, want_num, add_time, update_time, recording_time, ship_config, spec_name, is_draft)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      goodsId,
      nick,
      title,
      `${title}。下单后自动发货，虚拟资料一经售出不支持无理由退换，请确认后再购买。`,
      "",
      "[]",
      price,
      price,
      catIdByName[cat],
      cat,
      itemStatus,
      1,
      isCfg,
      productSeq % 5 === 0 ? 1 : 0,
      ri(50, 3500),
      ri(5, 400),
      ri(0, 40),
      fmt(created),
      fmt(updated),
      fmt(daysAgo(0, 9, ri(0, 59))),
      isCfg
        ? JSON.stringify({
            type: "card",
            card_type_id: ((productSeq % 5) + 1),
            notice: "付款后系统自动发送卡密，请及时查看订单详情。",
            specs: [{ name: "规格一", value: "标准版" }],
          })
        : "{}",
      productSeq % 4 === 0 ? "版本" : "",
      productSeq % 13 === 0 ? 1 : 0,
    ]
  );
}

/* 商品草稿 */
const draftTitles = [
  ["二手 Kindle 青春版 8G 可注册", "小渔杂货铺", "其他闲置"],
  ["2026 新版会计实操做账教程", "星河资源社", "学习资料"],
  ["家用投影仪租赁 周租", "小渔杂货铺", "生活服务"],
  ["PPT 高级动画模板包", "星河资源社", "学习资料"],
];
for (const [title, shop, cat] of draftTitles) {
  run("INSERT INTO product_drafts(title, store_name, category_name, payload, add_time, update_time) VALUES(?,?,?,?,?,?)", [
    title,
    shop,
    cat,
    JSON.stringify({ title, category_name: cat, price: ri(2, 50), description: title + " 的商品草稿，待完善后发布。" }),
    fmt(daysAgo(ri(1, 12), 15, 0)),
    fmt(daysAgo(ri(0, 2), 11, 0)),
  ]);
}

/* 采集记录 */
const collectActions = ["采集商品", "发布商品", "同步库存", "更新价格"];
const collectStatus = ["success", "success", "success", "failed", "running"];
for (let i = 0; i < 26; i++) {
  const st = pick(collectStatus);
  const act = pick(collectActions);
  run("INSERT INTO collect_runs(task_id, shop_id, goods_id, action, status, message, add_time) VALUES(?,?,?,?,?,?,?)", [
    "T" + (2026120000 + i),
    pick(shops).zhanghu,
    String(1000000000000 + ri(1, 90) * 137),
    act,
    st,
    st === "failed" ? "源商品已下架或链接失效" : st === "running" ? "正在处理中..." : "操作成功",
    fmt(daysAgo(ri(0, 6), ri(8, 22), ri(0, 59))),
  ]);
}

/* ---------- 订单 ---------- */
const buyers = [
  ["小鹿", "138****2201", "浙江省杭州市西湖区文三路 100 号"],
  ["阿哲", "139****8812", "江苏省南京市鼓楼区中山北路 8 号"],
  ["momo", "136****3345", "上海市浦东新区张杨路 500 弄 3 号 902"],
  ["橙子", "158****7766", "广东省深圳市南山区科技园南路 66 号"],
  ["北巷", "186****0192", "四川省成都市武侯区人民南路四段 12 号"],
  ["一只猫", "135****5567", "湖北省武汉市洪山区珞喻路 200 号"],
  ["半夏", "177****4431", "北京市朝阳区望京街 9 号院 2 号楼"],
  ["木子", "159****9087", "福建省厦门市思明区软件园二期 22 号"],
  ["晴天", "188****6612", "山东省青岛市市南区香港中路 40 号"],
  ["小七", "137****7734", "陕西省西安市雁塔区科技路 33 号"],
];
const statusPool = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 6, 6, 7, 8, 10]; // 1待付款 2待发货 3待收货 4交易完成 5交易关闭 6退款中 7退款成功 8买家取消 10交易成功
const allProducts = db.prepare("SELECT * FROM products").all();
let orderSeq = 0;

function addOrder(daysBack, statusOverride) {
  orderSeq++;
  const p = pick(allProducts);
  const b = pick(buyers);
  const d = daysAgo(daysBack, ri(0, 23), ri(0, 59));
  const st = statusOverride != null ? statusOverride : pick(statusPool);
  const pay = Number((p.price * (rnd() < 0.6 ? 1 : 1.03)).toFixed(2));
  const orderId = String(3317000000000000000n + BigInt(orderSeq * 7919 + ri(1000, 9999)));
  const nick = p.nick_id;
  const payTime = st === 1 ? null : fmt(d);
  const sendTime = [2, 3, 4, 10].includes(st) ? fmt(new Date(d.getTime() + ri(5, 240) * 60000)) : null;
  const money = Number((pay - (rnd() * 0.1)).toFixed(2));
  run(
    `INSERT INTO orders(nick_id, order_id, name, auction_pic_url, uid, buyer_id, uid_phone, user_full_name, user_address, money, pay, total_num, order_status, pay_time, create_time, send_time, beizu, rate, feedback, sku_zhi, goods_id, express_no, refund_money)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      nick,
      orderId,
      p.title,
      p.pic_url,
      b[0],
      String(2200000000000 + ri(100000, 999999)),
      b[1],
      b[0],
      b[2],
      money,
      pay,
      1,
      st,
      payTime,
      fmt(d),
      sendTime,
      [2, 3, 4, 10].includes(st) ? "系统自动发货" : "",
      st === 4 || st === 10 ? String(ri(4, 5)) : "",
      st === 4 ? pick(["资料很全，发货很快，好评！", "自动发货秒到，内容清晰完整。", "性价比很高，推荐购买。"]) : "",
      "",
      p.goods_id,
      [2, 3, 4, 10].includes(st) ? "SF" + ri(100000000000, 999999999999) : "",
      st === 7 ? Number((pay * 0.8).toFixed(2)) : 0,
    ]
  );
}
// 今天 6 单（含 4 待发货模拟真实运营）
addOrder(0, 2);
addOrder(0, 2);
addOrder(0, 2);
addOrder(0, 2);
addOrder(0, 3);
addOrder(0, 4);
for (let i = 1; i <= 14; i++) {
  const n = i <= 3 ? ri(8, 14) : ri(3, 9);
  for (let j = 0; j < n; j++) addOrder(i, null);
}

/* ---------- 评价 ---------- */
const ratedOrders = db.prepare("SELECT * FROM orders WHERE rate != '' LIMIT 12").all();
const rateTexts = [
  "发货真的快，资料内容很全，好评！",
  "自动发货秒到账，内容清晰，值得购买。",
  "价格实惠，客服回复也很及时。",
  "东西不错，和描述一致，下次还会来。",
  "用起来很方便，省了不少时间。",
  "资料很新，整理得很仔细，推荐。",
];
for (const o of ratedOrders) {
  const t = new Date(o.create_time.replace(" ", "T") + "+08:00");
  run(
    "INSERT INTO rates(order_id, goods_id, nick_id, item_title, auction_pic_url, buyer, rating, content, reply, rate_time, has_reply, has_append) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
    [
      o.order_id,
      o.goods_id,
      o.nick_id,
      o.name,
      o.auction_pic_url,
      o.uid,
      Number(o.rate) || 5,
      pick(rateTexts),
      rnd() < 0.4 ? "感谢您的支持，祝您使用愉快！" : "",
      fmt(new Date(t.getTime() + 86400000)),
      rnd() < 0.4 ? 1 : 0,
      0,
    ]
  );
}

/* ---------- 卡种 & 卡密 ---------- */
const cardTypeDefs = [
  ["学习资料通用卡", 1, "适用于学习资料类商品的自动发货"],
  ["影视会员月卡", 1, "月度会员兑换码"],
  ["软件工具周卡", 1, "软件工具类 7 天体验"],
  ["生活服务券", 1, "到店核销类券码"],
  ["游戏点券 100 元", 0, "暂停使用"],
];
for (const [name, status, remark] of cardTypeDefs) {
  run("INSERT INTO card_types(type_name, status, remark, add_time) VALUES(?,?,?,?)", [name, status, remark, fmt(daysAgo(ri(5, 40), 10, 0))]);
}
let cdkSeq = 0;
for (let t = 1; t <= 4; t++) {
  const ct = cardTypeDefs[t - 1];
  for (let i = 0; i < 12; i++) {
    cdkSeq++;
    const used = rnd() < 0.35 && ct[1] === 1;
    const order = used ? pick(db.prepare("SELECT order_id FROM orders").all()).order_id : "";
    run(
      "INSERT INTO card_cdks(type_id, type_name, title, cdk, batch_no, status, used_order_id, shop_zhanghu, add_time, use_time, remark) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      [
        t,
        ct[0],
        `${ct[0]} 批次 ${String(t).padStart(2, "0")}`,
        `CDK-${String(t).padStart(2, "0")}${String(ri(1000, 9999))}-${String(ri(1000, 9999))}-${String(ri(1000, 9999))}`,
        "B2026" + String(t).padStart(2, "0"),
        used ? 1 : 0,
        order,
        pick(shops).zhanghu,
        fmt(daysAgo(ri(2, 20), 14, 0)),
        used ? fmt(daysAgo(ri(0, 2), 16, 0)) : "",
        "",
      ]
    );
  }
}

/* ---------- 自动回复 ---------- */
const replies = [
  ["在吗", '["在吗","在不在","有人吗"]', "keyword", "text", "在的亲，有什么可以帮您？消息看到会第一时间回复您~", "fuzzy", "all", "[]", 1],
  ["发货时间", '["发货","什么时候发","多久发货"]', "keyword", "text", "您好，虚拟商品付款后系统自动发货，一般 1 分钟内到账；如未收到请查看订单详情或联系客服。", "fuzzy", "all", "[]", 1],
  ["自动发货说明", '["怎么用","怎么兑换","如何使用"]', "keyword", "text", "付款后请到订单详情查看卡密/链接，按说明步骤兑换即可。", "fuzzy", "product", "[]", 1],
  ["首次欢迎语", '["你好","您好","hi"]', "first", "text", "您好，欢迎光临！请问有什么可以帮您？", "exact", "all", "[]", 1],
  ["退款说明", '["退款","退货","能退吗"]', "keyword", "text", "虚拟资料一经发出不支持无理由退款，如遇文件损坏或内容不符，请联系客服核实处理。", "fuzzy", "all", "[]", 1],
  ["人工客服", '["人工","客服","转人工"]', "keyword", "text", "亲，人工客服在线时间为 9:00-22:00，请留言您的问题，我们会尽快回复。", "fuzzy", "all", "[]", 0],
];
for (const [kw, kws, rt, type, content, rule, scope, pids, status] of replies) {
  run(
    "INSERT INTO storereplies(keyword, keywords, match_type, reply_type, reply_content, reply_image, trigger_rule, scope, product_ids, status, nick_id, add_time, update_time) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
    [kw, kws, "fuzzy", type, content, "", rule, scope, pids, status, "", fmt(daysAgo(ri(3, 25), 11, 0)), fmt(daysAgo(ri(0, 3), 11, 0))]
  );
}

/* ---------- AI 回复 ---------- */
for (const s of shops) {
  run("INSERT INTO ai_reply_configs(shop_zhanghu, enabled, auto_reply, style, model, max_len, updated_at) VALUES(?,?,?,?,?,?,?)", [
    s.zhanghu,
    s.zhanghu === shops[0].zhanghu ? 0 : 0,
    0,
    "friendly",
    "default",
    100,
    fmt(daysAgo(2, 10, 0)),
  ]);
}
const aiKw = [
  ["发货时间", "虚拟商品付款后自动发货，通常 1 分钟内到账。"],
  ["怎么兑换", "请打开订单详情，复制卡密后按商品说明步骤兑换。"],
  ["可以便宜吗", "亲，价格已经很实惠了，多件购买可以咨询客服。"],
  ["支持退款吗", "虚拟资料发货后不支持无理由退款，如有问题请联系客服。"],
  ["有发票吗", "目前暂不支持开具发票，敬请谅解。"],
];
for (const [kw, rep] of aiKw) {
  run("INSERT INTO ai_keywords(keyword, reply, shop_zhanghu, add_time) VALUES(?,?,?,?)", [kw, rep, "", fmt(daysAgo(ri(2, 10), 10, 0))]);
}

/* ---------- 消息模板 ---------- */
const tpls = [
  ["发货成功通知", "ship", "您购买的「{商品名称}」已自动发货，订单号：{订单号}，请及时查看订单详情。", 1],
  ["新订单提醒", "order", "您有新的订单，订单号：{订单号}，金额：{金额} 元，请及时处理。", 1],
  ["退款申请通知", "refund", "订单 {订单号} 买家发起了退款申请，请尽快处理。", 1],
  ["自动评价内容", "rate", "感谢您的购买，系统已为您自动好评，祝您生活愉快！", 1],
  ["卡密不足提醒", "stock", "卡种「{卡种名称}」库存不足（剩余 {数量} 张），请及时补充卡密。", 1],
  ["每日经营日报", "daily", "昨日订单 {订单数} 笔，成交金额 {金额} 元，新增评价 {评价数} 条。", 0],
  ["买家取消订单", "cancel", "订单 {订单号} 已被买家取消。", 0],
  ["商品下架通知", "offline", "商品「{商品名称}」已被平台下架，请检查商品状态。", 1],
];
for (const [title, type, content, show] of tpls) {
  run("INSERT INTO message_templates(title, type, content, is_show, add_time, update_time) VALUES(?,?,?,?,?,?)", [title, type, content, show, fmt(daysAgo(ri(5, 30), 9, 0)), fmt(daysAgo(ri(0, 4), 9, 0))]);
}

/* ---------- 黑名单 ---------- */
const bl = [
  ["同行昵称A", "同行昵称A", "exact", 1, "竞品账号，不自动回复"],
  ["广告引流", "加微", "fuzzy", 1, "包含引流关键词的消息不回复"],
  ["刷单账号", "xy_demo_999", "exact", 1, "历史恶意下单账号"],
  ["恶意退款", "仅退款", "fuzzy", 0, "触发后转人工处理"],
];
for (const [title, kw, mt, show, remark] of bl) {
  run("INSERT INTO blacklist(title, keyword, match_type, is_show, remark, add_time) VALUES(?,?,?,?,?,?)", [title, kw, mt, show, remark, fmt(daysAgo(ri(1, 20), 10, 0))]);
}

/* ---------- 运行日志 ---------- */
const logs = [
  ["自动发货", "订单 {oid} 自动发货成功，已发送卡密", "success"],
  ["商品同步", "同步店铺 {shop} 商品列表完成，共 {n} 件", "info"],
  ["自动回复", "收到买家消息「{msg}」，命中关键词规则并自动回复", "info"],
  ["异常提醒", "订单 {oid} 发货失败：卡密库存不足", "warning"],
  ["系统任务", "定时任务：刷新店铺在线状态完成", "info"],
  ["自动评价", "订单 {oid} 已自动评价", "success"],
  ["订单同步", "拉取店铺 {shop} 最新订单 {n} 笔", "info"],
  ["异常提醒", "调用平台接口超时，已自动重试", "error"],
];
for (let i = 0; i < 42; i++) {
  const [title, tpl, type] = pick(logs);
  const s = shops[i % 2];
  const o = db.prepare("SELECT order_id FROM orders ORDER BY RANDOM() LIMIT 1").get();
  const content = tpl
    .replace("{oid}", o ? o.order_id : "3317000000000000000")
    .replace("{shop}", s.zhanghu)
    .replace("{n}", String(ri(5, 40)))
    .replace("{msg}", pick(["在吗", "什么时候发货", "怎么兑换", "可以退款吗"]));
  run("INSERT INTO operation_logs(title, content, type, operator, add_time) VALUES(?,?,?,?,?)", [title, content, type, "system", fmt(daysAgo(ri(0, 7), ri(0, 23), ri(0, 59)))]);
}

/* ---------- 通知配置 ---------- */
const notifyDefs = [
  ["new_order", "新订单通知", "有新订单时推送提醒"],
  ["paid", "付款成功通知", "买家付款成功后推送"],
  ["refund", "退款申请通知", "买家发起退款时推送"],
  ["stock", "库存不足提醒", "卡密或商品库存不足时推送"],
  ["rate", "新评价提醒", "买家评价后推送"],
  ["offline", "商品下架通知", "商品被平台下架时推送"],
  ["daily", "每日经营日报", "每天定时推送经营数据汇总"],
  ["system", "系统公告", "系统维护与功能更新通知"],
];
for (const [k, name, descr] of notifyDefs) {
  run("INSERT INTO notify_items(k, name, descr, enabled) VALUES(?,?,?,?)", [k, name, descr, k === "daily" || k === "system" ? 0 : 1]);
}

/* ---------- 权益 ---------- */
const benefitDefs = [
  ["商品管理", 1, 1], ["订单管理", 1, 1], ["自动发货", 1, 1], ["物流更新", 1, 1],
  ["卡卷系统", 1, 1], ["自动回复", 1, 1], ["自动评价", 1, 1], ["商品发布", 1, 1],
  ["自动上架", 1, 1], ["定时发布", 1, 1], ["自动免拼", 1, 1], ["多店管理", 1, 1],
  ["发货消息", 1, 1], ["收货消息", 1, 1], ["退款消息", 1, 1], ["自动求花", 1, 1],
  ["AI 智能回复", 1, 1], ["商品采集", 1, 1], ["订单统计", 1, 1], ["商品统计", 1, 1],
  ["模板管理", 1, 1], ["黑名单管理", 1, 1], ["运行日志", 1, 1],
];
benefitDefs.forEach(([fn, free, paid], i) => run("INSERT INTO vip_benefits(function, free, paid, sort) VALUES(?,?,?,?)", [fn, free, paid, i + 1]));

/* ---------- 权益记录 / 支付记录 ---------- */
const pays = [
  ["赞助版月卡", 29.9, "upgrade", 1, 30],
  ["赞助版季卡", 79.0, "upgrade", 1, 60],
  ["赞助版年卡", 268.0, "upgrade", 1, 90],
  ["免费版（默认）", 0, "free", 1, 120],
  ["赞助版月卡", 29.9, "upgrade", 0, 15],
];
for (const [title, amount, type, status, ago] of pays) {
  run("INSERT INTO pay_logs(title, amount, type, status, add_time, remark) VALUES(?,?,?,?,?,?)", [title, amount, type, status, fmt(daysAgo(ago, 14, 20)), status ? "支付成功" : "订单已关闭"]);
}

/* ---------- 文件 / 图片管理 ---------- */
run("INSERT INTO file_categories(pid, name, add_time) VALUES(?,?,?)", [0, "商品图片", fmt(daysAgo(20, 10, 0))]);
run("INSERT INTO file_categories(pid, name, add_time) VALUES(?,?,?)", [0, "卡密文件", fmt(daysAgo(18, 10, 0))]);
run("INSERT INTO file_categories(pid, name, add_time) VALUES(?,?,?)", [0, "社区素材", fmt(daysAgo(12, 10, 0))]);
const fileDefs = [
  [1, "商品主图", "cover-01.png", "/uploads/demo-cover.svg", "svg", 2048],
  [1, "详情页长图", "detail-long.png", "/uploads/demo-detail.svg", "svg", 5312],
  [1, "活动海报", "poster.png", "/uploads/demo-poster.svg", "svg", 4096],
  [2, "卡密模板", "cdk-template.csv", "/uploads/demo-cards.csv", "csv", 1024],
  [2, "发货说明", "ship-guide.txt", "/uploads/demo-guide.txt", "txt", 512],
  [3, "社区头图", "banner.png", "/uploads/demo-banner.svg", "svg", 3072],
  [3, "分享二维码", "qrcode.png", "/uploads/demo-qr.svg", "svg", 1536],
];
for (const [pid, name, real, url, ext, size] of fileDefs) {
  run("INSERT INTO files(pid, name, real_name, url, ext, size, add_time) VALUES(?,?,?,?,?,?,?)", [pid, name, real, url, ext, size, fmt(daysAgo(ri(1, 15), 10, 0))]);
}

/* ---------- 社区 ---------- */
const ccats = [
  ["全部", "Grid", 0],
  ["资源广场", "Shop", 1],
  ["卡卷货源", "Ticket", 2],
  ["货源求购", "Search", 3],
  ["资源出售", "Sell", 4],
];
for (const [name, icon, sort] of ccats) {
  run("INSERT INTO community_categories(name, icon, sort) VALUES(?,?,?)", [name, icon, sort]);
}
const postDefs = [
  ["欢迎来到社区广场", 2, "社区广场是大家交流经验、发布供需信息的公共板块。请遵守社区规范，文明交流，共同维护良好的社区氛围。\n\n发帖前请选择正确的板块分类，禁止发布违规内容。", ["#公告", "#新手指南"], 1, 1],
  ["分享：虚拟资料店铺的自动发货配置思路", 2, "整理了自动发货的完整流程：先建卡种，再批量导入卡密，最后给商品绑定卡种。卡密不足时记得打开库存提醒。", ["#经验分享", "#自动发货"], 0, 0],
  ["求购：稳定影视会员货源", 3, "长期求购影视会员月卡货源，要求秒到账、支持售后，有货的朋友欢迎评论区留言。", ["#货源求购"], 0, 0],
  ["卡券货源：本月新到一批学习资料通用卡", 2, "新到学习资料通用卡一批，支持小额起订，有需要的可以私信联系。", ["#卡卷货源"], 0, 1],
  ["经验：如何降低虚拟商品的售后率", 2, "做好三件事：详情页写清楚使用方式、自动回复覆盖常见问题、发货后主动发送使用提醒。", ["#经验分享"], 0, 0],
  ["出售：闲置二手显示器一台", 4, "15.6 寸便携显示器，1080P，九成新，同城可当面交易。", ["#资源出售"], 0, 0],
  ["【置顶】社区发帖规范（必读）", 2, "一、请按板块分类发帖；二、禁止重复刷屏、无意义灌水；三、禁止发布违法违规内容；四、交易请自行甄别风险。", ["#公告"], 1, 1],
  ["新版本更新内容速览，欢迎反馈建议", 2, "新版本更新了统计图表、批量发货、AI 回复配置等功能，欢迎大家体验并在评论区反馈。", ["#更新日志"], 0, 0],
  ["求购：考研英语真题电子版", 3, "求购近十年考研英语真题电子版，带解析的优先。", ["#货源求购"], 0, 0],
  ["分享：我的店铺日常运营时间表", 2, "早上看订单和消息，中午补卡密库存，晚上核对统计报表，稳定的节奏能减少很多漏发。", ["#经验分享"], 0, 0],
];
postDefs.forEach(([title, cid, content, tags, top, pub], i) => {
  const created = daysAgo(ri(0, 9), ri(8, 22), ri(0, 59));
  run(
    "INSERT INTO community_posts(category_id, author, author_avatar, title, content, images, is_top, is_public, likes, collects, comments_count, views, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    [cid, i % 3 === 0 ? "社区管理员" : pick(["小渔", "星河", "阿远", "橙子"]), "", title, content, JSON.stringify(tags), top, pub, ri(2, 120), ri(0, 40), 0, ri(50, 3000), fmt(created), fmt(created)]
  );
});
const postIds = db.prepare("SELECT id FROM community_posts").all();
const commentTexts = ["写得很详细，收藏了！", "感谢分享，正好需要。", "同求，蹲一个靠谱货源。", "学到了，回头试试看。", "支持一下，顶顶顶。"];
for (let i = 0; i < 16; i++) {
  const pid = pick(postIds).id;
  run("INSERT INTO community_comments(post_id, author, content, likes, created_at) VALUES(?,?,?,?,?)", [pid, pick(["小鹿", "momo", "阿哲", "半夏", "晴天"]), pick(commentTexts), ri(0, 20), fmt(daysAgo(ri(0, 5), ri(8, 22), ri(0, 59)))]);
}
db.exec("UPDATE community_posts SET comments_count = (SELECT COUNT(*) FROM community_comments c WHERE c.post_id = community_posts.id)");
for (let i = 0; i < 3; i++) {
  run("INSERT INTO community_notices(user, content, post_id, is_read, created_at) VALUES(?,?,?,?,?)", [
    "admin",
    pick(["你的帖子收到了新的评论", "你的帖子收到了新的点赞", "有人收藏了你的帖子"]),
    pick(postIds).id,
    0,
    fmt(daysAgo(i, 10 + i, 0)),
  ]);
}

console.log("Seed done.");
console.log("admin account: admin / 123456");
