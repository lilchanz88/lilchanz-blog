import { getCollection, type CollectionEntry } from 'astro:content';
import { postPath, tagUrl } from './url';

export type Post = CollectionEntry<'posts'>;

/** 已发布文章（过滤 draft），按日期倒序 */
export async function getPublishedPosts(): Promise<Post[]> {
  // 开发时热更新可能将 glob 排除的关于页重新加入集合。
  const posts = await getCollection('posts', ({ id, data }) => id !== '_about' && !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** 文件名形如 2026-05-03-第一篇博客，URL 里去掉日期前缀更干净 */
export function postSlug(post: Post): string {
  return post.id.replace(/^\d{4}-\d{2}-\d{2}-/, '');
}

export function postUrl(post: Post): string {
  return postPath(postSlug(post));
}

/** 标签 -> 文章数，按数量倒序 */
export function collectTags(posts: Post[]): { tag: string; count: number; posts: Post[] }[] {
  const map = new Map<string, Post[]>();
  for (const post of posts) {
    for (const tag of post.data.tags) {
      const list = map.get(tag);
      if (list) list.push(post);
      else map.set(tag, [post]);
    }
  }
  return [...map.entries()]
    .map(([tag, list]) => ({ tag, count: list.length, posts: list }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-CN'));
}

export { tagUrl };

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * frontmatter 里的 date 是 YAML 时间戳（2026-05-03 20:00:00），
 * 内容层解析时按 UTC 处理，所以这里统一用 UTC 取值，
 * 避免构建机器时区（Asia/Shanghai）把日期推到第二天。
 */

/** 2026-09-03 */
export function formatDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** 09-03 */
export function formatMonthDay(date: Date): string {
  return `${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function formatDateTimeAttr(date: Date): string {
  return `${formatDate(date)}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

const CJK_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;
const WORD_RE = /[A-Za-z0-9_]+/g;

/** 阅读时长估算：中文按 400 字/分钟，英文按 220 词/分钟 */
export function readingTime(body: string | undefined): number {
  if (!body) return 1;
  const cjk = (body.match(CJK_RE) || []).length;
  const words = (body.replace(CJK_RE, ' ').match(WORD_RE) || []).length;
  return Math.max(1, Math.round(cjk / 400 + words / 220));
}

/** 文章摘要：优先用 frontmatter 的 description */
export function postSummary(post: Post, max = 120): string {
  if (post.data.description) return post.data.description;
  const plain = (post.body || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > max ? `${plain.slice(0, max)}…` : plain;
}
