# 双 Mac 同步指南（ForkedExtensions → ExtensionsMods）

> 本文件描述个人 fork 的多机同步工作流。所有个人改动都在 `my-mods-v2` 等分支上，两台 Mac 通过 GitHub（`Caffeine19/extensions`）同步。

## 仓库与目录布局

| 路径                                           | 说明                                                          |
| ---------------------------------------------- | ------------------------------------------------------------- |
| `ExtensionsMods/`                             | `Caffeine19/extensions` 的全量 clone，工作分支 `my-mods-v2`  |
| `ExtensionsModsWorktrees/apple-photos-list-detail/` | `apl-list-detail` 分支的 git worktree（apple-photos 变体）    |
| `ForkedExtensions/`                            | **冻结备份**（迁移前的 15 个独立 fork，含全部历史；不要再改） |
| `ForkedExtensions-backup-2026-10-03.tar.gz`    | 迁移前的全量 tar 备份（752MB）                                |
| `ForkPatches/`                                | 迁移用的 patch 存档（审计用，可删）                           |
| `setup/`（`setup.ts` + `extensions.yaml`）    | sparse-checkout 扩展清单（裸名 YAML 列表，唯一事实来源）+ 新 Mac 一键初始化脚本（deno run） |

## 分支说明

- `my-mods-v2` — 主线：17 个扩展的全部个人改动（基于上游最新 + 单个重建提交）
- `my-mods` / `backup/my-mods-2026-11-23` — 旧主线（已归档，含 merge 历史）
- `apl-list-detail` — apple-photos 变体：列表+详情预览、list/grid 切换
- `apl-no-compression` — apple-photos 变体：导出不压缩
- `apl-all-well` — apple-photos 变体：list-detail + no-compression 合体
- `wip/vscode-active-entries` — vscode 未完成的 active-entries 实验（仅存档）

## Mac B 首次搭建

```bash
# 1. GitHub 认证
gh auth login

# 2. 克隆（全量历史，约 18GB，可安全用任何 Git GUI 浏览）
cd /Volumes/Dev/Code/raycast   # 或任意目录，保持兄弟布局
git clone --sparse -b my-mods-v2 https://github.com/Caffeine19/extensions ExtensionsMods
cd ExtensionsMods

# 3. 一键初始化：先检出 setup/ 子目录（cone 模式 sparse clone 默认不含子目录），
#    再用 deno 运行：checkout my-mods-v2 → 按 setup/extensions.yaml 设置 sparse-checkout
#    → 补 upstream remote → 逐个 npm install 并 npm run dev 注册进 Raycast（15 秒后自动超时退出）
git sparse-checkout add setup
deno run --allow-read --allow-run setup/setup.ts
# 加 --dry-run 可预览将执行的命令而不产生任何副作用。
# 脚本依赖 deno（运行 setup.ts）与 node/npm（装依赖），可重复执行；
# 装依赖前确认 Node 版本满足各扩展 package.json 的 engines。

# 4. apple-photos list-detail 变体（可选，与 Mac A 相同布局）
git worktree add ../ExtensionsModsWorktrees/apple-photos-list-detail apl-list-detail

# 5. 删除 Raycast 里指向旧 ForkedExtensions 路径的 dev 扩展，避免重复条目

# 6. VS Code 安装 Deno 扩展（denoland.vscode-deno）——setup.ts 才有类型提示；
#    .vscode/settings.json 已随仓库共享（git.autofetch 关闭 + deno.enablePaths 只接管 setup/），
#    改它时注意：.vscode 被 .gitignore 忽略，新文件需 git add -f
```

## 日常双端工作流

1. **开工前**：`git pull`（在 ExtensionsMods 内）
2. **收工前**：`git commit` + `git push`
3. 两台机器都会改代码 → 严格执行"先 pull 后改"，避免同文件并发编辑
4. apple-photos 变体的改动在对应 worktree 分支上提交，同样 push

## 新增扩展

### 情况 1：上游已有，想改它（最常见）

```bash
git fetch upstream
git merge upstream/main        # 在 my-mods 上
git sparse-checkout add extensions/<扩展名>   # 关键：不加则目录不会检出到本地
# 同步清单：在 setup/extensions.yaml 的 extensions 列表里加一项 "- <扩展名>"（裸名，不带 extensions/ 前缀）
cd extensions/<扩展名> && npm install
timeout 15 npm run dev || true # 注册进 Raycast，几秒后 Ctrl-C
# 开发改动 → commit + push，之后进入日常同步循环
```

### 情况 2：上游没有，从零新建

1. Raycast 里新建扩展模板（或 `npx init-raycast` 脚手架），或手写 `package.json` + `src/`
2. 目录放到 `extensions/<扩展名>/`，把裸名写进 `setup/extensions.yaml` 并执行 `git sparse-checkout add extensions/<扩展名>`
3. `git add` + commit（作为新扩展提交）+ push
4. `cd extensions/<扩展名> && npm install && npm run dev` 注册测试

### 情况 3：需要独立实验分支

```bash
git worktree add ../ExtensionsModsWorktrees/<名字> <分支名>
# 在 worktree 里改，push 后按需合回 my-mods（同 apple-photos 变体）
```

> 新增/删除扩展后，同步更新 `setup/extensions.yaml`（sparse-checkout 清单的唯一事实来源，裸名 YAML 列表）。
> 另一台 Mac `git pull` 后重跑 `deno run --allow-read --allow-run setup/setup.ts`（或手动 `git sparse-checkout add/remove extensions/<扩展名>`），
> 否则文件不会出现在工作目录。

## 更新上游（raycast/extensions）

> **定期同步已由 Copilot automation 接管**：每周五 10:00 自动 fetch + merge `upstream/main`
> 到 `my-mods-v2`,受影响扩展构建全绿才 push,每次发邮件报告(冲突/构建失败会停住等人工)。
> 下面的手动流程保留,冲突或构建失败后需要人工处理时使用。

```bash
git fetch upstream
git merge upstream/main   # 在 my-mods-v2 上；冲突只出现在改过的扩展目录
npm install               # 每个受影响的扩展目录
git push
```

## 向上游贡献改动（开 PR 到 raycast/extensions）

个人改动默认只留在 `my-mods-v2`（日常 `npm run dev` 使用）。**不能在 `my-mods-v2` 上直接跑
`npm run publish`**——它会把 17 个扩展的全部个人改动带进 PR。只有值得上游的改动才抽成独立分支：

```bash
git fetch upstream
git checkout -b pr/<扩展名> upstream/main        # 从上游最新开干净分支
git checkout my-mods-v2 -- extensions/<扩展名>   # 只带入该扩展的改动（已进暂存区）

# 同一扩展目录内准备：package.json 升版本号、CHANGELOG.md 加 "## {PR_MERGE_DATE}" 条目、
# package.json contributors 加自己（Raycast 官方贡献要求）
cd extensions/<扩展名>
npm install && npm run lint && npm run build     # 验证必须全过

git commit -m ":sparkles: <改动描述>"
git push -u origin pr/<扩展名>
gh pr create --repo raycast/extensions --base main --head Caffeine19:pr/<扩展名>
```

- 也可在该扩展目录跑 `npm run publish`（= `npx @raycast/api@latest publish`，需 GitHub 授权），
  会自动向 raycast/extensions 开 PR 并 squash 提交；效果同 `gh pr create`，已登录 `gh` 时后者更可控
- 旧流程「Raycast 里 `Fork Extension` → 改代码 → `npm run publish`」属于单扩展独立 fork 仓库，
  不适用于本多扩展 monorepo
- 纯个人偏好、不适合上游的改动不开 PR，留在 `my-mods-v2`
- PR 合并后回 `my-mods-v2` 执行 `git fetch upstream && git merge upstream/main` 同步（见上一节）

## 防膨胀：partial clone 懒加载与 GUI 自动 fetch（2026-11-22 事故）

本仓库是 `--filter=blob:none` 的 partial clone：本地只有提交和目录树，文件内容（blob）按需从
GitHub 懒加载。2026-11-22 凌晨 GitKraken 打开仓库约 40 分钟后，`.git/objects` 膨胀到约 500GB：

1. GitKraken 默认每 1 分钟自动 fetch 一次，且无视 `remote.*.fetch` 配置、一次拉全部分支
   （`FETCH_HEAD` 出现全部 13 个分支即为证据）；官方至今不支持 partial clone。
2. 渲染提交图 / commit diff / blame 需要文件内容 → 触发懒加载：每个对象起一个 `git fetch`
   子进程、连带下载被请求对象引用的一切、对象之间无 delta 压缩（Git 官方文档明示的低效路径）。
3. 松散对象来不及 `gc` 打包，体积进一步放大。

### 防复发清单

- [ ] **GitKraken → Preferences → General → Auto-Fetch Interval → 0**（应用级设置，只能手动；
      也不要在这个仓库里用 GitKraken 浏览提交图/历史 diff）
- [x] **VS Code 工作区 `.vscode/settings.json`** 已关闭 `git.autofetch`，随仓库提交、两台 Mac 共享
- [ ] 历史检索用命令行限定范围与路径：`git log -S x A..B -- path`，避免全历史 pickaxe
- [ ] 大批量操作后手动跑一次 `git maintenance run`
- [ ] 需要彻底禁止懒加载时：`git --no-lazy-fetch ...`（git ≥ 2.45）或 `GIT_NO_LAZY_FETCH=1`；
      代价是 pull/checkout 需要新 blob 时会直接失败，按需使用
- [ ] 磁盘暴涨时只清理按 mtime 确认属于自己的 `tmp_pack_*`；**不要手删整个 `.git/objects`**
      （会连未 push 的提交对象一起删掉）

## 提交规范

gitmoji 风格：`:sparkles: 新功能`、`:bug: 修 bug`、`:wrench: 杂项配置`、`:memo: 文档`、`:busts_in_silhouette: 贡献者`、`:fire: 删除`。
