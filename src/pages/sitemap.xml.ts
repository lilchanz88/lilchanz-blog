import type { APIRoute } from 'astro';
import { collectTags, getPublishedPosts, postSlug } from '../utils/posts';
import { withBase } from '../utils/url';

const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async ({ site }) => {
  const origin = site ?? new URL('https://lilchanz88.github.io');
  const posts = await getPublishedPosts();
  const latest = posts[0]?.data.date;

  const staticPages = ['/', '/archive/', '/tags/', '/about/'];
  const entries: { loc: string; lastmod?: Date }[] = [
    ...staticPages.map((path) => ({ loc: new URL(withBase(path), origin).href, lastmod: latest })),
    ...posts.map((post) => ({
      loc: new URL(withBase(`/posts/${postSlug(post)}/`), origin).href,
      lastmod: post.data.date,
    })),
    ...collectTags(posts).map(({ tag }) => ({
      loc: new URL(withBase(`/tags/${tag}/`), origin).href,
      lastmod: latest,
    })),
  ];

  const urls = entries
    .map(({ loc, lastmod }) =>
      [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        lastmod ? `    <lastmod>${lastmod.toISOString()}</lastmod>` : '',
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
