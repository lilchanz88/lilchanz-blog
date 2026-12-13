const BASE = import.meta.env.BASE_URL || '/';
const BASE_PREFIX = BASE.endsWith('/') ? BASE.slice(0, -1) : BASE;

const PROTOCOL_RE = /^[a-z][a-z0-9+.-]*:/i;

/**
 * 给站内绝对路径补上 base（/lilchanz-blog/），幂等。
 * 外链、协议相对地址、页内锚点、相对路径都原样返回。
 */
export function withBase(path: string): string {
  if (!path) return path;
  if (path.startsWith('#') || path.startsWith('//') || PROTOCOL_RE.test(path)) return path;
  if (!path.startsWith('/')) return path;
  if (!BASE_PREFIX) return path;
  if (path === BASE_PREFIX || path.startsWith(BASE)) return path;
  return `${BASE_PREFIX}${path}`;
}

/** 标签页地址 */
export function tagUrl(tag: string): string {
  return withBase(`/tags/${encodeURIComponent(tag)}/`);
}

/** 文章页地址 */
export function postPath(slug: string): string {
  return withBase(`/posts/${encodeURIComponent(slug)}/`);
}
