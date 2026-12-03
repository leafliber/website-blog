# leafliber 的博客

这个仓库使用 Firefly 6.17.0 和 Astro 构建，默认发布到 `https://leafliber.github.io/website-blog/`。模板取自 [CuteLeaf/Firefly 的 5de25c4 版本](https://github.com/CuteLeaf/Firefly/tree/5de25c40cf3778451107dd2508e869536dac27ad)，保留了主题的 [MIT 许可证](LICENSE)。

## 首次发布前改什么

| 内容 | 在哪里改 | 当前预设和操作 |
| --- | --- | --- |
| 站名和搜索结果摘要 | [siteConfig.ts](src/config/siteConfig.ts) | `title` 和 `navbar.title` 暂用「leafliber 的博客」。填写 `subtitle`、`description`、`keywords`。核对 `siteStartDate`、`timezone` 和 `SITE_LANG`。 |
| 作者资料和联系方式 | [profileConfig.ts](src/config/profileConfig.ts)、[关于页](src/content/spec/about.md) | `name` 和 GitHub 链接暂用仓库所有者，`bio` 留空。补上简介、公开联系方式和关于页正文，把 `avatar` 指向自己的头像。 |
| 首页和导航外观 | [backgroundWallpaper.ts](src/config/backgroundWallpaper.ts)、[图片素材](src/assets/images)、[站点图标](public/favicon) | 在 `common.homeText` 改横幅标题、副标题和链接。在 `src.desktop`、`src.mobile` 改壁纸，使用视频时检查 `src.playerUrl`。导航 Logo 和浏览器图标由 `siteConfig.navbar.logo`、`siteConfig.favicon` 指定。 |
| 第一篇文章 | [文章目录](src/content/posts) | `firefly.md` 是首页置顶示例。可先用 `pnpm new-post first-post` 创建自己的文章，在文件头填写标题、发布日期、摘要、封面和分类。将演示文章设为 `draft: true` 可从生产列表和文章页撤下。 |
| 公告、菜单和侧栏 | [announcementConfig.ts](src/config/announcementConfig.ts)、[navBarConfig.ts](src/config/navBarConfig.ts)、[sidebarConfig.ts](src/config/sidebarConfig.ts) | 修改「这是一则示例公告」和按钮链接，选择需要展示的菜单和组件。启用广告组件前，先换掉示例推广链接。 |
| 动态、项目、相册 | [动态](src/content/dynamic)、[项目](src/content/projects)、[galleryConfig.ts](src/config/galleryConfig.ts)、[相册图片](public/gallery) | 这些栏目含演示数据。相册的 `id` 对应图片目录，示例加密相册含公开的示例密码和提示。暂时不用的栏目可在 `siteConfig.ts` 顶部的 `pages` 关闭。 |
| 友链和书签 | [friendsConfig.ts](src/config/friendsConfig.ts)、[友链申请模板](src/content/spec/friends.mdx)、[booknavConfig.ts](src/config/booknavConfig.ts) | 替换示例友链和书签。申请模板里的 `site` 含原作者的邮箱、网址和头像，填写自己的资料后再打开 `showCustomContent`。 |

第一篇文章准备好后，也请检查[加密文章示例](src/content/posts/encrypted-demo.md)和加密相册。两处都预填了演示密码和提示，可随演示内容一起撤下。

### 按需启用

- **评论和留言板**。在 [commentConfig.ts](src/config/commentConfig.ts) 选择服务并填写自己的配置。使用 Giscus 时要替换 `repo`、`repoId`、`category`、`categoryId`。当前 `type` 为 `none`，接通评论后可打开 `pages.guestbook`，并编辑[留言板文案](src/content/spec/guestbook.md)。
- **打赏**。当前 `pages.sponsor` 关闭。要启用，请先替换 [sponsorConfig.ts](src/config/sponsorConfig.ts) 中的收款方式、Ko-fi 和爱发电地址、赞助记录，以及[收款码图片](public/assets/images/sponsor)，再打开页面。
- **统计和媒体账号**。在 [analyticsConfig.ts](src/config/analyticsConfig.ts) 填自己的统计 ID。需要追番或游戏列表时，先在 `siteConfig.ts` 替换对应的 Bilibili UID、Bangumi/VNDB 用户 ID 或 MyAnimeList 用户名和 Client ID，再启用相应栏目。
- **音乐、文章许可和页脚**。在 [musicConfig.ts](src/config/musicConfig.ts) 换掉示例歌单或隐藏播放器。在 [licenseConfig.ts](src/config/licenseConfig.ts) 选择自己文章的许可，当前显示 CC BY-NC-SA 4.0。自定义页脚可编辑 [FooterConfig.html](src/config/FooterConfig.html)。

## 本地运行

部署工作流使用 Node.js 24 和 `package.json` 锁定的 pnpm 12.23.0。从仓库根目录运行以下命令，然后打开终端打印的本地地址。

```sh
npm install --global pnpm@12.23.0
pnpm install --frozen-lockfile
pnpm dev
```

要在本机检查与 GitHub Pages 相同的产物和搜索索引，可按以下方式构建，再打开 `http://localhost:4321/website-blog/`。

```sh
PAGES_BASE_PATH=/website-blog pnpm build
PAGES_BASE_PATH=/website-blog pnpm preview
```

## 发布到 GitHub Pages

1. 在仓库的 [Settings → Pages](https://github.com/leafliber/website-blog/settings/pages) 中，把 **Build and deployment → Source** 设为 **GitHub Actions**。
2. 将准备发布的内容提交并推送到 `main`。如果空仓库需要先有一次推送才能选择发布源，选好后到 **Actions → Deploy to GitHub Pages → Run workflow**，选择 `main` 手动运行一次。
3. 在 [部署记录](https://github.com/leafliber/website-blog/actions/workflows/deploy.yml) 查看结果。工作流把 `dist/` 发布到 Pages，部署成功后用任务给出的地址访问。以后推送到 `main` 会自动更新。

绑定自定义域名时，在 Pages 设置中配置域名和 DNS，并把 `siteConfig.site_url` 改为带协议的域名。工作流会从 Pages 读取站点子路径。

更多主题选项见[配置索引](src/config/README.md)和 [Firefly 使用文档](https://docs-firefly.cuteleaf.cn/)。
