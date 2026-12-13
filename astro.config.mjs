import { defineConfig } from 'astro/config';
import { rehypeSiteLinks } from './src/plugins/rehype-site-links.mjs';

const base = '/lilchanz-blog/';

export default defineConfig({
  site: 'https://lilchanz88.github.io',
  base,
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
    },
    // 站内路径补 base、标题锚点、表格滚动容器（实现见 src/plugins/rehype-site-links.mjs）
    rehypePlugins: [[rehypeSiteLinks, { base }]],
  },
});
