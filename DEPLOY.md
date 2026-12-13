# chan蝉 部署手顺

线上地址：https://lilchanz88.github.io/lilchanz-blog/
仓库：github.com/lilchanz88/lilchanz-blog（main 分支）
原理：推送到 main → GitHub Actions 自动构建 Astro → 发布到 GitHub Pages。**不需要手动构建上传。**

## 日常更新（三步）

1. 写文章：在 `src/content/posts/` 新建 `YYYY-MM-DD-标题.md`，头部格式：

   ```yaml
   ---
   title: 文章标题
   date: 2026-12-13 10:00:00
   categories:
     - 数仓
   tags:
     - SQL
   description: 一句话摘要
   coverImg: /blog/xxx.webp   # 可选，图片放 public/blog/
   draft: true                # 可选，草稿不发布
   ---
   ```

2. 本地预览（可选）：`pnpm dev` → http://localhost:4321/lilchanz-blog/

3. 一键部署：

   ```bash
   ./deploy.sh                # 自动提交+推送，1-2 分钟后生效
   ./deploy.sh "post: 新文章标题"   # 或自定义提交信息
   ```

## 注意

- 本机默认 node 损坏，手动跑 pnpm 前先执行：
  `export PATH=/opt/homebrew/opt/node@22/bin:$PATH`
  （deploy.sh 只用 git，不受影响；GitHub 云端构建用正常 node 22）
- 改站名/描述：只改 `src/consts.ts`
- 改配色/样式：`src/styles/global.css`（顶部 CSS 变量）
- 构建失败排查：https://github.com/lilchanz88/lilchanz-blog/actions 看日志
- 手动触发重新部署：Actions 页面 → Deploy Blog → Run workflow