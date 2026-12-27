# Leafiber

[Leafiber](https://blog.leafiber.me/) 使用 Firefly 6.17.0 和 Astro 构建，由 Cloudflare Workers 托管静态文件。模板取自 [CuteLeaf/Firefly 的 5de25c4 版本](https://github.com/CuteLeaf/Firefly/tree/5de25c40cf3778451107dd2508e869536dac27ad)，保留了主题的 [MIT 许可证](LICENSE)。

## 本地写作

安装下文的依赖后，在项目根目录运行 `pnpm studio`，打开 [Leafiber 写作台](http://127.0.0.1:4322/)。服务只监听本机，关闭终端前可以按 Ctrl+C 停止。端口被占用时可以用 `STUDIO_PORT=4323 pnpm studio`。

1. 直接输入标题和正文，或点「新建文章」。停笔约一秒自动保存为本地草稿，也可以按 ⌘ S 或 Ctrl S。空白页面不会创建文件。重新加载会打开此标签页上次编辑的文章。
2. 用「文章设置」填写网址、摘要、日期、分类和标签。新文默认按标题生成拼音网址，并存放在 `src/content/posts/<目录>/index.md`。之后改标题或网址会保留原文件位置。也可打开已有的 Markdown 和 MDX 文件。
3. 在正文里粘贴、拖入或选择图片，封面可在文章设置中单独上传。配图放在文章同级的 `images/` 文件夹，单张上限 12 MB。导出的 Markdown 只包含图片路径，移动文章时也要带上图片。
4. 分栏预览支持常用 Markdown。另开终端运行 `pnpm dev` 后，点「博客预览」在 [本地博客](http://127.0.0.1:4321/) 检查 Firefly 扩展语法、组件和主题排版。只打开可信的 MDX 内容。

左侧可以按标题、正文、分类和标签搜索。文件在其他编辑器中被修改时，可重新读取或另存为草稿。回收站将文章移到被 Git 忽略的 `.leafiber/trash/`，保留配图，点击回收站里的文章即可恢复。

### 从写作台发布

- 「本地转正稿」把 `draft` 改为 `false`，下次正式构建会收录文章。转回草稿或移到回收站也只影响本机。草稿标记只控制文章是否展示，提交到公开仓库的源码和配图仍可能被访问。
- 确保本地 `main` 与 `origin/main` 同步。点击「发布」，核对目标和文件列表后确认「发布到 GitHub」。写作台使用本机 Git 身份与凭据，仅提交当前文章和它引用的本地配图并推送到 `origin/main`。其他站点配置或文章删除需要单独提交。
- 推送成功后，Cloudflare Workers Builds 自动构建并更新 [线上博客](https://blog.leafiber.me/)。可以在 [GitHub 提交记录](https://github.com/leafliber/website-blog/commits/main/) 查看对应提交的检查状态。无需保持写作台开启或再执行部署命令。

写作台代码位于 [studio](studio/)，不会进入静态站点。运行 `pnpm test:studio` 可在临时目录和本地 Git 仓库中测试读写与发布。

## 首次发布前改什么

| 内容 | 在哪里改 | 当前预设和操作 |
| --- | --- | --- |
| 站名和搜索结果摘要 | [siteConfig.ts](src/config/siteConfig.ts) | `SITE_NAME` 统一设置站名、导航栏标题、首页横幅和作者名，当前为 Leafiber。站点描述和关键词也引用这个名称。 |
| 作者资料和联系方式 | [profileConfig.ts](src/config/profileConfig.ts)、[关于页](src/content/spec/about.md) | 作者名沿用站名，GitHub 链接指向账号 `leafliber`。可在 `bio` 填写个人简介，在 `avatar` 设置头像。更名时同步修改关于页正文。 |
| 首页和导航外观 | [backgroundWallpaper.ts](src/config/backgroundWallpaper.ts)、[图片素材](src/assets/images)、[导航图标](src/icons/leafiber.svg)、[浏览器图标](public/favicon) | 在 `common.homeText` 改横幅标题、副标题和链接。在 `src.desktop`、`src.mobile` 改壁纸，使用视频时检查 `src.playerUrl`。导航 Logo 和浏览器图标由 `siteConfig.navbar.logo`、`siteConfig.favicon` 指定。 |
| 第一篇文章 | [文章目录](src/content/posts) | 推荐用 `pnpm studio` 写作。命令行也可以运行 `pnpm new-post first-post`，该命令默认生成正稿，写草稿时请手动设置 `draft: true`。 |
| 公告、菜单和侧栏 | [announcementConfig.ts](src/config/announcementConfig.ts)、[navBarConfig.ts](src/config/navBarConfig.ts)、[sidebarConfig.ts](src/config/sidebarConfig.ts) | 公告默认关闭。发布时填写正文和可选的按钮链接，在侧栏配置中按需开启桌面端和移动端的 `announcement` 组件。启用广告组件前，先换掉示例推广链接。 |
| 项目和相册 | [项目](src/content/projects)、[galleryConfig.ts](src/config/galleryConfig.ts)、[相册图片](public/gallery) | 在项目目录添加 Markdown 文件。在 `albums` 中填写相册的 `id` 和 `name`，图片放在 `public/gallery/<id>/`。 |
| 动态 | [动态](src/content/dynamic)、[siteConfig.ts](src/config/siteConfig.ts)、[sidebarConfig.ts](src/config/sidebarConfig.ts) | 动态默认关闭。启用时打开 `pages.dynamic`，再按需开启桌面和移动端的最新动态组件。 |
| 友链和书签 | [friendsConfig.ts](src/config/friendsConfig.ts)、[友链页补充内容](src/content/spec/friends.mdx)、[booknavConfig.ts](src/config/booknavConfig.ts) | 两个页面均已启用，列表为空。在 `friendsConfig` 添加友链，在 `booknavConfig` 添加书签分组。要展示友链申请说明，可编辑 `friends.mdx` 并打开 `showCustomContent`。 |

### 按需启用

- **评论和留言板**。在 [commentConfig.ts](src/config/commentConfig.ts) 选择服务并填写自己的配置。使用 Giscus 时要替换 `repo`、`repoId`、`category`、`categoryId`。当前 `type` 为 `none`，接通评论后可打开 `pages.guestbook`，并编辑[留言板文案](src/content/spec/guestbook.md)。
- **打赏**。当前 `pages.sponsor` 关闭。要启用，请先替换 [sponsorConfig.ts](src/config/sponsorConfig.ts) 中的收款方式、Ko-fi 和爱发电地址、赞助记录，以及[收款码图片](public/assets/images/sponsor)，再打开页面。
- **统计和媒体账号**。在 [analyticsConfig.ts](src/config/analyticsConfig.ts) 填自己的统计 ID。需要追番或游戏列表时，先在 `siteConfig.ts` 替换对应的 Bilibili UID、Bangumi/VNDB 用户 ID 或 MyAnimeList 用户名和 Client ID，再启用相应栏目。
- **音乐、文章许可和页脚**。在 [musicConfig.ts](src/config/musicConfig.ts) 换掉示例歌单或隐藏播放器。在 [licenseConfig.ts](src/config/licenseConfig.ts) 选择自己文章的许可，当前显示 CC BY-NC-SA 4.0。自定义页脚可编辑 [FooterConfig.html](src/config/FooterConfig.html)。

## 本地运行

建议使用 Node.js 24 和 `package.json` 锁定的 pnpm 12.23.0。从仓库根目录运行以下命令，然后打开终端打印的本地地址。

```sh
npm install --global pnpm@12.23.0
pnpm install --frozen-lockfile
pnpm dev
```

要在本机检查正式站点的页面和搜索索引，按以下方式构建并打开预览命令输出的地址。

```sh
pnpm build
pnpm preview
```

## 发布到 Cloudflare Workers

Worker 名为 `leafiber-blog`。[wrangler.jsonc](wrangler.jsonc) 将 `dist/` 作为静态资源目录，绑定 `blog.leafiber.me`，关闭 `workers.dev` 和版本预览地址。自定义域名应与 [siteConfig.ts](src/config/siteConfig.ts) 的 `site_url` 一致。

**自动部署** Cloudflare 在 `leafiber-blog` 的「设置 → 构建」中直接连接 GitHub 仓库 `leafliber/website-blog`。生产分支为 `main`，根目录为 `/`，构建命令为 `pnpm run build`，部署命令为 `npx wrangler deploy`。写作台发布和普通 Git 推送都会触发部署。凭据由 Cloudflare 管理，GitHub Actions 不需要 Cloudflare 密钥。

**检查上线状态** 在 Cloudflare 的「Workers 和 Pages → leafiber-blog → 部署」中核对提交号和构建日志。也可以在 GitHub Actions 手动运行 [Verify live Leafiber site](https://github.com/leafliber/website-blog/actions/workflows/verify-site.yml)，检查 HTTPS 首页、站点地图和写作台接口的隔离情况。该检查不会重新发布站点。

**本机应急部署** 先运行 `pnpm exec wrangler whoami` 确认账号，尚未登录时运行 `pnpm exec wrangler login`。核对 `git status` 后再执行 `pnpm run deploy`。该命令会重新构建并上传本机的完整站点，包含未提交的正稿和 `public/` 中的文件。只检查配置时可在构建后运行 `pnpm exec wrangler deploy --dry-run`。

更多主题选项见[配置索引](src/config/README.md)和 [Firefly 使用文档](https://docs-firefly.cuteleaf.cn/)。
