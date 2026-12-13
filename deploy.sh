#!/bin/zsh
# chan蝉 一键部署：提交全部变更并推送，GitHub Actions 自动构建上线
set -e
cd "$(dirname "$0")"

if [ -z "$(git status --porcelain)" ]; then
  echo "没有变更，无需部署。"
  exit 0
fi

git add -A
git commit -m "${1:-update: 内容更新 $(date +%Y-%m-%d)}"
git push origin main

echo ""
echo "已推送。约 1-2 分钟后生效："
echo "  https://lilchanz88.github.io/lilchanz-blog/"
echo "构建进度：https://github.com/lilchanz88/lilchanz-blog/actions"