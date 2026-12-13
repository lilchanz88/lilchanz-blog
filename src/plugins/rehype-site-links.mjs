/**
 * rehype 插件（纯 JS，零依赖）
 *
 * 1. 站内绝对路径规范化：/blog/x.webp -> /lilchanz-blog/blog/x.webp
 *    - 幂等：已经带 base 的路径不会重复拼接
 *    - 兼容 VitePress 遗留的 Vue 绑定写法 <img :src="'/lilchanz-blog/x.svg'">
 *    - 站内 .md 链接（VitePress 遗留）若无映射，则退化成纯文本，避免死链
 * 2. 给 h1-h6 生成 id 并追加锚点 <a class="heading-anchor">，
 *    锚点本身不含文本（"#" 由 CSS ::before 生成），因此不会影响标题文本与 TOC。
 * 3. 表格包一层 .table-wrap（移动端横向滚动），图片补 loading / decoding。
 *
 * 注意：Astro 的流水线是 用户 rehype 插件 -> rehypeHeadingIds -> rehypeRaw，
 * 所以这里要自己生成 id（rehypeHeadingIds 发现已有 id 会直接沿用），
 * 并且要同时处理 raw 节点（原始 HTML 此时还没被解析成元素）。
 */

const PROTOCOL_RE = /^[a-z][a-z0-9+.-]*:/i;
const HEADING_RE = /^h[1-6]$/;

function normalizeBase(base) {
  if (!base || base === '/') return '/';
  let b = base.startsWith('/') ? base : `/${base}`;
  if (!b.endsWith('/')) b += '/';
  return b;
}

/** 去掉已存在的 base，返回站内绝对路径（保留前导 /） */
function stripBase(url, base) {
  if (base === '/') return url;
  if (url === base.slice(0, -1)) return '/';
  if (url.startsWith(base)) return `/${url.slice(base.length)}`;
  return url;
}

function withBase(url, base) {
  if (typeof url !== 'string' || url === '') return url;
  const value = url.trim();
  if (value === '') return url;
  if (value.startsWith('#') || value.startsWith('//') || PROTOCOL_RE.test(value)) return value;
  if (!value.startsWith('/')) return value; // 相对路径保持原样
  const path = stripBase(value, base);
  return base === '/' ? path : `${base.slice(0, -1)}${path}`;
}

/** 读取 Vue 绑定里的字符串字面量，如 "'/a/b.svg'" -> "/a/b.svg" */
function readLiteral(raw) {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  const m = /^(['"])([\s\S]*)\1$/.exec(value);
  if (!m) return null;
  const inner = m[2];
  if (inner.includes('${') || inner.includes('+')) return null;
  return inner;
}

function createSlugger() {
  const seen = new Map();
  return (text) => {
    let slug = String(text)
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^\p{L}\p{N}\-_]/gu, '')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!slug) slug = 'section';
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    return count === 0 ? slug : `${slug}-${count}`;
  };
}

function toText(node) {
  if (!node || typeof node !== 'object') return '';
  if (node.type === 'text' || node.type === 'raw') return typeof node.value === 'string' ? node.value : '';
  if (Array.isArray(node.children)) return node.children.map(toText).join('');
  return '';
}

export function rehypeSiteLinks(options = {}) {
  const base = normalizeBase(options.base);
  const legacy = options.legacy ?? {};

  return function transformer(tree) {
    const slug = createSlugger();

    /** 处理 href：返回字符串表示保留，null 表示这个链接需要退化成纯文本 */
    function resolveHref(href) {
      const value = href.trim();
      if (value === '' || value.startsWith('#') || value.startsWith('//') || PROTOCOL_RE.test(value)) return value;
      if (!value.startsWith('/')) return value;
      const path = stripBase(value, base);
      if (/\.mdx?(#.*)?$/i.test(path)) {
        const key = path.replace(/#.*$/, '');
        const mapped = legacy[key];
        return mapped ? withBase(mapped, base) : null;
      }
      return withBase(value, base);
    }

    function normalizeProperties(node) {
      const props = node.properties;
      if (!props) return false;

      // VitePress 遗留的 Vue 绑定：:src / :href
      for (const key of Object.keys(props)) {
        if (key.charCodeAt(0) !== 58 /* ':' */) continue;
        const target = key.slice(1);
        if (target === 'src' || target === 'href') {
          const literal = readLiteral(props[key]);
          if (literal !== null) props[target] = literal;
        }
        delete props[key];
      }

      if (typeof props.src === 'string') props.src = withBase(props.src, base);
      if (typeof props.href === 'string') {
        const next = resolveHref(props.href);
        if (next === null) return true; // 标记：调用方把 <a> 拆成纯文本
        props.href = next;
      }
      return false;
    }

    function rewriteRaw(html) {
      return html
        .replace(/(\s):(src|href)(\s*=\s*)(["'])([\s\S]*?)\4/g, (match, ws, attr, eq, quote, val) => {
          const literal = readLiteral(val);
          if (literal === null) return match;
          return `${ws}${attr}${eq}${quote}${attr === 'href' ? resolveHref(literal) ?? literal : withBase(literal, base)}${quote}`;
        })
        .replace(/(\s)(src|href)(\s*=\s*)(["'])([^"']*)\4/g, (match, ws, attr, eq, quote, val) => {
          if (val === '') return match;
          const next = attr === 'href' ? resolveHref(val) ?? val : withBase(val, base);
          return `${ws}${attr}${eq}${quote}${next}${quote}`;
        });
    }

    function addAnchor(node) {
      node.properties = node.properties || {};
      if (typeof node.properties.id !== 'string' || node.properties.id === '') {
        node.properties.id = slug(toText(node));
      }
      const id = node.properties.id;
      const hasAnchor = (node.children || []).some(
        (child) => child && child.type === 'element' && child.tagName === 'a' && child.properties?.className?.includes?.('heading-anchor'),
      );
      if (hasAnchor) return;
      node.children = node.children || [];
      node.children.push({
        type: 'element',
        tagName: 'a',
        properties: { className: ['heading-anchor'], href: `#${id}`, ariaHidden: 'true', tabIndex: -1 },
        children: [],
      });
    }

    function walk(node) {
      if (!node || typeof node !== 'object') return;

      if (node.type === 'raw' && typeof node.value === 'string') {
        node.value = rewriteRaw(node.value);
        return;
      }

      if (node.type === 'element') {
        const unwrap = normalizeProperties(node);
        if (unwrap) {
          node.data = { ...(node.data || {}), unwrapLink: true };
        }
        if (HEADING_RE.test(node.tagName)) addAnchor(node);
        if (node.tagName === 'img') {
          node.properties = node.properties || {};
          node.properties.loading ??= 'lazy';
          node.properties.decoding ??= 'async';
        }
      }

      if (!Array.isArray(node.children)) return;

      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];

        walk(child);

        // 站内 .md 死链 -> 纯文本（walk 之后才知道它需要被拆开）
        if (child && child.type === 'element' && child.data?.unwrapLink) {
          const kids = Array.isArray(child.children) ? child.children : [];
          node.children.splice(i, 1, ...kids);
          i += kids.length - 1;
          continue;
        }

        if (child && child.type === 'element' && child.tagName === 'table') {
          const cls = node.properties?.className;
          const alreadyWrapped = node.type === 'element' && node.tagName === 'div' && Array.isArray(cls) && cls.includes('table-wrap');
          if (!alreadyWrapped) {
            node.children[i] = {
              type: 'element',
              tagName: 'div',
              properties: { className: ['table-wrap'] },
              children: [child],
            };
          }
        }
      }
    }

    walk(tree);
  };
}

export default rehypeSiteLinks;
