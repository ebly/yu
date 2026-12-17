/* 统一 API 客户端：fetch + token(Authori-zation 头) + 统一解包 */
const TOKEN_KEY = "ekadmin_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}
export function setToken(t) {
  localStorage.setItem(TOKEN_KEY, t || "");
  document.cookie = `token=${encodeURIComponent(t || "")}; path=/; max-age=${7 * 24 * 3600}`;
}
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  document.cookie = "token=; path=/; max-age=0";
}

function buildQuery(params) {
  if (!params) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    sp.append(k, String(v));
  }
  const s = sp.toString();
  return s ? "?" + s : "";
}

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

async function request(method, url, { params, body, raw } = {}) {
  const headers = { Accept: "application/json" };
  const token = getToken();
  if (token) headers["Authori-zation"] = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const resp = await fetch(`/adminapi${url}${buildQuery(params)}`, { method, headers, body: payload });
  let json;
  try {
    json = await resp.json();
  } catch {
    throw new Error(`请求失败 (${resp.status})`);
  }
  if (raw) return json;
  if (json && json.status === 110003) {
    clearToken();
    if (onUnauthorized) onUnauthorized();
    throw new Error(json.msg || "登录已过期，请重新登录");
  }
  if (!json || json.status !== 200) {
    throw new Error((json && json.msg) || "请求失败");
  }
  return { data: json.data, msg: json.msg };
}

export const api = {
  get: (url, params) => request("GET", url, { params }),
  post: (url, body, params) => request("POST", url, { body, params }),
  upload: (url, formData) => request("POST", url, { body: formData }),
};
