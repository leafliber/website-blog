import { createHash, randomUUID } from "node:crypto";
import {
	existsSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import path from "node:path";
import { slug as githubSlug } from "github-slugger";
import matter from "gray-matter";
import { pinyin } from "pinyin-pro";
import sharp from "sharp";

export const postBase = "src/content/posts";
const trashBase = ".leafiber/trash";
export const imageExt = /\.(?:jpe?g|png|gif|webp|avif)$/i;
const postExt = /\.mdx?$/;
const yaml = matter.engines.yaml;
const maxPostSize = 2 * 1024 * 1024;
const fallbackTitle = "未命名文章";

export class StudioError extends Error {
	constructor(message, status = 400) {
		super(message);
		this.status = status;
	}
}

export function check(condition, message, status) {
	if (!condition) throw new StudioError(message, status);
}

export function digest(data) {
	return createHash("sha256").update(data).digest("hex");
}

function validatePath(id) {
	check(
		typeof id === "string" &&
			id
				.split("/")
				.every(
					(seg) => seg && !seg.startsWith(".") && !/[\p{Cc}\\:]/u.test(seg),
				),
		"无效的文件路径",
	);
}

// All user-selected files stay under a known root. Never follow links inside it.
function local(root, base, id) {
	validatePath(id);
	let file = root;
	for (const piece of [...base.split("/"), ...id.split("/")]) {
		file = path.join(file, piece);
		const info = lstatSync(file, { throwIfNoEntry: false });
		check(!info?.isSymbolicLink(), "不能通过符号链接访问文件");
	}
	return file;
}

export function fileFor(root, id, trash = false) {
	check(postExt.test(id), "仅支持 .md 和 .mdx 文章");
	return local(root, trash ? trashBase : postBase, id);
}

function* walk(dir, prefix = "") {
	if (!existsSync(dir)) return;
	for (const file of readdirSync(dir, { withFileTypes: true })) {
		if (file.name.startsWith(".")) continue;
		const id = prefix + file.name;
		if (file.isDirectory()) yield* walk(path.join(dir, file.name), `${id}/`);
		else if (file.isFile() && postExt.test(id)) yield id;
	}
}

function docInfo(root, id, trash = false) {
	const file = fileFor(root, id, trash);
	const info = lstatSync(file, { throwIfNoEntry: false });
	check(info?.isFile(), "找不到这篇文章，请刷新列表", 404);
	check(info.size <= maxPostSize, "文章超过 2 MB，请用本地编辑器打开");
	const raw = readFileSync(file, "utf8");
	const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(
		raw,
	);
	check(match && match.index === 0, "缺少 YAML 文章信息");
	let data;
	try {
		// Parse only YAML. Do not invoke gray-matter's automatic language detection.
		data = yaml.parse(match[1]);
	} catch {
		throw new StudioError("文章信息不是有效的 YAML，请检查文件头");
	}
	check(
		data &&
			typeof data.title === "string" &&
			data.published &&
			!Number.isNaN(Date.parse(data.published)),
		"请检查文章标题和日期",
	);
	const inferred = id
		.replace(postExt, "")
		.split("/")
		.map((s) => githubSlug(s))
		.join("/")
		.replace(/\/index$/, "");
	const post = {
		id,
		version: digest(raw),
		modified: info.mtimeMs,
		trash,
		title: data.title,
		draft: data.draft === true,
		slug: String(data.slug || inferred),
		published: new Date(data.published).toISOString().slice(0, 10),
		category: String(data.category ?? ""),
		tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
		image: String(data.image ?? ""),
		description: String(data.description ?? ""),
		body: raw.slice(match[0].length),
	};
	const header = match[0].endsWith("\n") ? match[0] : `${match[0]}\n`;
	return { data, raw, header, post };
}

export function getPost(root, id, trash = false) {
	return docInfo(root, id, trash).post;
}

export function listPosts(root, trash = false, query = "") {
	const base = trash ? trashBase : postBase;
	const dir = path.dirname(local(root, base, "index.md"));
	const result = [];
	for (const id of walk(dir)) {
		try {
			const { body, ...row } = getPost(root, id, trash);
			const text = body.replace(/\s+/g, " ");
			const near = query
				? Math.max(0, text.toLowerCase().indexOf(query.toLowerCase()) - 24)
				: 0;
			result.push({ ...row, excerpt: text.slice(near, near + 120) });
		} catch (err) {
			result.push({
				id,
				title: id,
				trash,
				error: err instanceof StudioError ? err.message : "文件无法读取",
				tags: [],
				modified: 0,
			});
		}
	}
	return result.sort((a, b) => b.modified - a.modified);
}

function autoSlug(title) {
	return (
		pinyin(title, { toneType: "none", nonZh: "consecutive", separator: "-" })
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.slice(0, 72)
			.replace(/^-|-$/g, "") || "post"
	);
}

function text(value, limit, name) {
	check(
		typeof value === "string" && !value.includes("\0") && value.length <= limit,
		`${name}无效或过长`,
	);
	return value;
}

function validateSlug(slug) {
	check(
		slug.length <= 180 &&
			slug
				.split("/")
				.every(
					(part) =>
						/^[\p{L}\p{N}_-][\p{L}\p{N}._-]*$/u.test(part) &&
						!postExt.test(part),
				),
		"网址可以使用文字、数字、短横线、下划线和路径分隔符 /",
	);
}

function versionMatches(post, version) {
	check(post.version === version, "磁盘上的文件已有改动，请先处理冲突", 409);
}

function atomicWrite(file, content, old) {
	const temp = path.join(path.dirname(file), `.${randomUUID()}.tmp`);
	mkdirSync(path.dirname(file), { recursive: true });
	try {
		writeFileSync(temp, content, { flag: "wx" });
		check(
			old
				? existsSync(file) && readFileSync(file, "utf8") === old.raw
				: !existsSync(file),
			"磁盘上的文件已有改动",
			409,
		);
		renameSync(temp, file);
	} finally {
		if (existsSync(temp)) unlinkSync(temp);
	}
}

export function savePost(root, input, statusChange, copy = false) {
	const old = input.id && !copy ? docInfo(root, input.id) : null;
	if (old) versionMatches(old.post, input.version);
	const title = text(input.title, 300, "标题").trim() || fallbackTitle;
	const body = text(input.body, maxPostSize, "正文");
	const published = text(input.published, 10, "日期");
	check(
		/^\d{4}-\d\d-\d\d$/.test(published) &&
			Number.isFinite(Date.parse(published)) &&
			new Date(published).toISOString().startsWith(published),
		"请填写有效的发布日期",
	);
	let slug = copy ? "" : text(input.slug, 180, "文章网址").trim();
	if (!old || slug !== old.post.slug) {
		const taken = new Set(
			listPosts(root)
				.filter((p) => p.id !== old?.post.id)
				.map((p) => p.slug?.toLowerCase()),
		);
		if (!slug) {
			const base = autoSlug(title === fallbackTitle ? "post" : title);
			slug = base;
			for (
				let i = 2;
				taken.has(slug) || existsSync(path.join(root, postBase, slug));
				i++
			)
				slug = `${base}-${i}`;
		}
		validateSlug(slug);
		check(!taken.has(slug.toLowerCase()), "文章网址已存在，请换一个");
	}
	// A recovered draft must keep resolving the original relative image paths.
	let id = old?.post.id || `${slug}/index.md`;
	if (copy) {
		fileFor(root, input.id);
		id = path.posix.join(
			path.posix.dirname(input.id),
			`copy-${randomUUID()}${path.extname(input.id)}`,
		);
	}
	const file = fileFor(root, id);
	if (!old) check(!existsSync(file), "文章目录已存在，请换一个网址");
	check(Array.isArray(input.tags) && input.tags.length <= 50, "请检查文章标签");
	const fields = {
		title,
		published,
		description: text(input.description, 3000, "摘要"),
		image: text(input.image, 2048, "封面").trim(),
		tags: [
			...new Set(
				input.tags.map((t) => text(t, 100, "标签").trim()).filter(Boolean),
			),
		],
		category: text(input.category, 150, "分类").trim(),
		draft: statusChange ?? old?.post.draft ?? true,
		slug,
	};
	if (!fields.draft)
		check(title !== fallbackTitle && body.trim(), "请先填写标题和正文再发布");
	const data = old?.data ?? {};
	let changed = false;
	for (const [key, value] of Object.entries(fields)) {
		if (old && JSON.stringify(value) === JSON.stringify(old.post[key]))
			continue;
		data[key] = key === "published" ? new Date(published) : value;
		changed = true;
	}
	const eol = old?.header.includes("\r\n") ? "\r\n" : "\n";
	const header = changed
		? (
				"---\n" +
				yaml
					.stringify(data, { lineWidth: -1 })
					.replace(
						/^published: (\d{4}-\d\d-\d\d)T00:00:00\.000Z$/m,
						"published: $1",
					) +
				"---\n"
			).replaceAll("\n", eol)
		: old.header;
	const raw = header + body.replace(/\r?\n/g, eol);
	check(Buffer.byteLength(raw) <= maxPostSize, "文章不能超过 2 MB");
	if (raw !== old?.raw) atomicWrite(file, raw, old);
	return getPost(root, id);
}

export function movePost(root, { id, version }, restore) {
	const current = getPost(root, id, restore);
	versionMatches(current, version);
	const target = fileFor(root, id, !restore);
	check(!existsSync(target), "已存在同名文章，请先在本地处理同名文件");
	if (restore)
		check(
			!listPosts(root).some((p) => p.slug === current.slug),
			"文章网址已被其他文章使用",
		);
	mkdirSync(path.dirname(target), { recursive: true });
	renameSync(fileFor(root, id, restore), target);
	return getPost(root, id, !restore);
}

// Markdown and the theme both resolve local images relative to the source file.
export function imageFile(root, id, src) {
	fileFor(root, id);
	check(
		typeof src === "string" && imageExt.test(src) && !src.startsWith("//"),
		"无效的图片路径",
	);
	const asset = src.startsWith("/")
		? local(root, "public", src.slice(1))
		: local(root, postBase, path.posix.join(path.posix.dirname(id), src));
	check(
		lstatSync(asset, { throwIfNoEntry: false })?.isFile(),
		`找不到图片 ${src}`,
		404,
	);
	return asset;
}

export async function uploadImage(root, id, bytes) {
	getPost(root, id);
	const image = sharp(bytes, { limitInputPixels: 50000000 });
	const meta = await image.metadata().catch(() => null);
	const type =
		meta?.format === "heif" && meta.compression === "av1"
			? "avif"
			: meta?.format;
	check(
		["png", "jpeg", "gif", "webp", "avif"].includes(type),
		"请选择 PNG、JPEG、GIF、WebP 或 AVIF 图片",
	);
	check(meta.width * meta.height <= 50000000, "图片尺寸过大");
	await image
		.resize(1, 1)
		.toBuffer()
		.catch(() => {
			throw new StudioError("图片数据损坏");
		});
	const relative = `./images/${randomUUID()}.${type}`;
	const file = local(
		root,
		postBase,
		path.posix.join(path.posix.dirname(id), relative),
	);
	mkdirSync(path.dirname(file), { recursive: true });
	writeFileSync(file, bytes, { flag: "wx" });
	return { src: relative };
}
