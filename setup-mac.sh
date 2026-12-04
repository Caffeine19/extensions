#!/usr/bin/env bash
# 新 Mac（或新 clone）一键初始化：按根目录 extensions.manifest 检出扩展、
# 补 upstream remote、逐个安装依赖并注册进 Raycast。可重复执行。
#
# 放在仓库根目录：cone 模式的 sparse clone 只检出根目录文件，脚本必须随手可见。
#
# 用法：
#   git clone --sparse -b my-mods-v2 https://github.com/Caffeine19/extensions ExtensionsMods
#   cd ExtensionsMods && ./setup-mac.sh
set -euo pipefail

cd "$(dirname "$0")"

manifest=extensions.manifest
[ -f "$manifest" ] || { echo "错误：找不到 $manifest" >&2; exit 1; }

# 跳过注释与空行；扩展目录名不含空格，按空白拆分是安全的
extensions=$(grep -v -e '^#' -e '^[[:space:]]*$' "$manifest" || true)
[ -n "$extensions" ] || { echo "错误：$manifest 里没有扩展条目" >&2; exit 1; }

# 1. 回到工作分支（clone 可能停在 main）
git checkout my-mods-v2

# 2. 按清单设置 sparse-checkout：根目录文件 + 清单中的扩展目录
git sparse-checkout set $extensions

# 3. 补上游 remote（用于同步 raycast/extensions）
if ! git remote get-url upstream >/dev/null 2>&1; then
  git remote add upstream https://github.com/raycast/extensions
fi

echo "注意：各扩展 package.json 的 engines 对 Node 版本要求不同，装依赖前确认当前版本。"
echo

# 4. 逐个装依赖并注册进 Raycast（npm run dev 的导入是持久的，超时退出即可）
for d in $extensions; do
  echo "==> $d"
  (
    cd "$d"
    npm install --no-audit --no-fund
    timeout 15 npm run dev || true
  )
done

cat <<'EOF'

初始化完成。剩余手动步骤：
  1. gh auth login（若尚未登录 GitHub）
  2. 删除 Raycast 中指向旧 ForkedExtensions 路径的 dev 扩展，避免重复条目
EOF
