import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
	fileFor,
	getPost,
	imageFile,
	listPosts,
	movePost,
	postBase,
	savePost,
	uploadImage,
} from "../studio/posts.mjs";
import { preview } from "../studio/preview.mjs";
import { publish, review } from "../studio/publish.mjs";
import { createStudio } from "../studio/server.mjs";

const article = {
	title: "第一篇文章",
	published: "2026-12-12",
	category: "随笔",
	tags: ["生活", "生活", "旅行"],
	description: "第一行\n第二行",
	slug: "",
	image: "",
	draft: false,
	body: "一段正文\n\n## 你好\n",
};
const picture = readFileSync(
	new URL("../public/favicon/leafiber-32.png", import.meta.url),
);
function workspace(t) {
	const root = mkdtempSync(path.join(tmpdir(), "leafiber-test-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	return root;
}

test("new posts are unique drafts, keep their paths, and reject stale revisions", (t) => {
	const root = workspace(t);
	assert.deepEqual(listPosts(root), []);
	const post = savePost(root, article);
	assert.equal(post.id, "di-yi-pian-wen-zhang/index.md");
	assert.equal(post.draft, true);
	assert.deepEqual(post.tags, ["生活", "旅行"]);
	const another = savePost(root, article);
	assert.equal(another.slug, `${post.slug}-2`);
	assert.throws(
		() => savePost(root, { ...post, slug: another.slug }),
		/网址已存在/,
	);
	assert.throws(
		() => savePost(root, { ...article, published: "2026-02-30" }),
		/日期/,
	);
	const edit = savePost(root, {
		...post,
		title: "变更标题",
		slug: "blog/spring",
	});
	assert.equal(edit.id, post.id);
	assert.equal(edit.slug, "blog/spring");
	assert.throws(() => savePost(root, post), /磁盘/);
	assert.throws(() => movePost(root, post, false), /磁盘/);
	assert.equal(getPost(root, post.id).title, edit.title);
	assert.equal(savePost(root, edit, false).draft, false);
});

test("editing an existing MDX file keeps its extensions, timestamps and author settings", (t) => {
	const root = workspace(t);
	const id = "guide/原稿.mdx";
	const file = fileFor(root, id);
	mkdirSync(path.dirname(file), { recursive: true });
	const header =
		"---\r\ntitle: 原稿\r\npublished: 2026-12-03T14:20:00Z\r\npinned: true\r\nauthor: Me\r\nseriesOrder: 3\r\n---\r\n";
	writeFileSync(file, `${header}Hello`);
	const post = getPost(root, id);
	const edit = savePost(root, { ...post, body: "test\n<Component />" });
	assert.equal(readFileSync(file, "utf8"), `${header}test\r\n<Component />`);
	const changed = savePost(root, { ...edit, category: "教程", tags: [] });
	assert.equal(changed.draft, false);
	assert.match(readFileSync(file, "utf8"), /seriesOrder: 3/);
	assert.match(readFileSync(file, "utf8"), /pinned: true/);
	assert.match(readFileSync(file, "utf8"), /2026-12-03T14:20:00/);
	assert.match(readFileSync(file, "utf8"), /author: Me/);
});

test("trash restores the original Markdown and leaves referenced photos intact", async (t) => {
	const root = workspace(t);
	const post = savePost(root, article);
	const { src } = await uploadImage(root, post.id, picture);
	const updated = savePost(root, { ...post, image: src });
	const trashed = movePost(root, updated, false);
	assert.equal(listPosts(root).length, 0);
	assert.equal(listPosts(root, true).length, 1);
	assert.deepEqual(readFileSync(imageFile(root, post.id, src)), picture);
	const restored = movePost(root, trashed, true);
	assert.equal(restored.version, updated.version);
	assert.equal(restored.image, src);
	assert.equal(listPosts(root, true).length, 0);
});

test("post and picture paths cannot escape via traversal, arbitrary extensions or symlinks", async (t) => {
	const root = workspace(t);
	const post = savePost(root, article);
	symlinkSync(root, path.join(root, postBase, "link"), "dir");
	for (const id of [
		"../secret.md",
		"/abs.md",
		"link/test.md",
		".env",
		"./x.js",
		"x/../../test.md",
		"foo\\bar.md",
	]) {
		assert.throws(() => fileFor(root, id));
	}
	for (const src of [
		"../../test.png",
		"../link/private.png",
		"/../test.png",
		"//test",
		"./file.md",
	]) {
		assert.throws(() => imageFile(root, post.id, src));
	}
	assert.throws(() => savePost(root, { ...article, slug: "../../folder" }));
	await assert.rejects(uploadImage(root, post.id, Buffer.from("not an image")));
	assert.deepEqual(
		listPosts(root).map((item) => item.id),
		[post.id],
	);
});

test("sanitized Markdown handles tables, task lists, and local images", () => {
	const result = preview({
		id: "spring/index.md",
		body: [
			"## 标题",
			"",
			"- [x] ok",
			"",
			"| A | B |",
			"|---|---|",
			"| 1 | 2 |",
			"",
			"![花](./images/flower.png)",
			"",
			'<script>alert(1)</script><b onclick="alert(1)">Hi</b>',
			"[link](javascript:alert(1))",
		].join("\n"),
	});
	assert.match(result.html, /<h2>标题/);
	assert.match(result.html, /<table>/);
	assert.match(result.html, /disabled/);
	assert.match(result.html, /\/api\/image/);
	assert.doesNotMatch(result.html, /script|onclick|alert\(/i);
	assert.deepEqual(result.images, ["./images/flower.png"]);
});

test("HTTP workspace binds locally, checks request origin, and exports real Markdown", async (t) => {
	const root = workspace(t);
	const server = createStudio(root).listen(0, "127.0.0.1");
	await once(server, "listening");
	t.after(() => {
		server.closeAllConnections();
		server.close();
	});
	const base = `http://127.0.0.1:${server.address().port}`;
	const write = (origin, extra = {}) =>
		fetch(`${base}/api/save`, {
			method: "POST",
			headers: { origin, ...extra },
			body: JSON.stringify(article),
		});
	assert.equal(
		(await write("https://example.com", { "X-Leafiber-Studio": "1" })).status,
		403,
	);
	assert.equal((await write(base)).status, 403);
	assert.equal((await fetch(`${base}/package.json`)).status, 404);
	assert.equal((await fetch(`${base}/`)).status, 200);
	assert.equal(listPosts(root).length, 0);
	const post = await (await write(base, { "X-Leafiber-Studio": "1" })).json();
	assert.equal(post.draft, true);
	const raw = await (
		await fetch(`${base}/api/download?id=${encodeURIComponent(post.id)}`)
	).text();
	assert.equal(raw, readFileSync(fileFor(root, post.id), "utf8"));
});

test("a recovered draft keeps relative images without overwriting an external edit", async (t) => {
	const root = workspace(t);
	const post = savePost(root, article);
	const image = await uploadImage(root, post.id, picture);
	const disk = savePost(root, { ...post, body: "外部版本" });
	const edits = {
		...post,
		body: `${"段落".repeat(160)}文末关键词`,
		image: image.src,
	};
	assert.throws(() => savePost(root, edits), /磁盘/);
	const copy = savePost(root, edits, true, true);
	assert.notEqual(copy.id, post.id);
	assert.equal(copy.draft, true);
	assert.equal(getPost(root, post.id).version, disk.version);
	assert.equal(
		imageFile(root, copy.id, copy.image),
		imageFile(root, post.id, image.src),
	);
	assert(
		listPosts(root, false, "关键词").some((row) =>
			row.excerpt.includes("关键词"),
		),
	);
});

test("review and publication use only the selected article and images in a local Git remote", async (t) => {
	const root = workspace(t);
	const remote = workspace(t);
	const git = (...args) =>
		execFileSync("git", args, {
			cwd: root,
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"],
			env: { ...process.env, GIT_ALLOW_PROTOCOL: "file" },
		}).trim();
	git("init", "-b", "main");
	git("config", "user.email", "studio@example.test");
	git("config", "user.name", "Studio tests");
	git("config", "commit.gpgsign", "false");
	git("init", "--bare", "-b", "main", remote);
	git("remote", "add", "origin", remote);
	writeFileSync(path.join(root, "README.md"), "baseline");
	git("add", "README.md");
	git("commit", "-m", "test: baseline");
	const post = savePost(root, article);
	assert.match((await review(root, post)).reason, /首次/);
	git("push", "-u", "origin", "main");
	writeFileSync(path.join(root, "README.md"), "pending independent work");
	git("add", "README.md");
	const other = savePost(root, { ...article, slug: "other-post" });
	const inline = await uploadImage(root, post.id, picture);
	const unused = await uploadImage(root, post.id, picture);
	const cover = await uploadImage(root, post.id, picture);
	const edited = savePost(root, {
		...post,
		image: cover.src,
		body: `![插图](${inline.src})`,
	});
	const plan = await review(root, edited);
	assert.equal(plan.files.length, 3);
	assert(plan.token);
	await assert.rejects(
		publish(root, { ...edited, token: "not-approved" }),
		/重新确认/,
	);
	assert.equal(getPost(root, post.id).draft, true);
	const result = await publish(root, { ...edited, token: plan.token });
	assert(!result.error, result.error);
	assert.equal(result.post.draft, false);
	assert.equal(git("diff", "--cached", "--name-only"), "README.md");
	const published = git(
		"--git-dir",
		remote,
		"ls-tree",
		"-r",
		"--name-only",
		"main",
	).split("\n");
	assert.deepEqual(published.sort(), ["README.md", ...plan.files].sort());
	assert.equal(git("--git-dir", remote, "show", "main:README.md"), "baseline");
	assert(!published.includes(`${postBase}/${other.id}`));
	assert(existsSync(imageFile(root, post.id, unused.src)));
	assert.match(
		git("--git-dir", remote, "show", `main:${plan.files[0]}`),
		/draft: false/,
	);
});
