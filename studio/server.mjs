import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
	check,
	fileFor,
	getPost,
	imageFile,
	listPosts,
	movePost,
	StudioError,
	savePost,
	uploadImage,
} from "./posts.mjs";
import { preview } from "./preview.mjs";
import { publish, safeReview } from "./publish.mjs";

const project = fileURLToPath(new URL("../", import.meta.url));
const assets = new Map([
	["/", "index.html"],
	["/studio.css", "studio.css"],
	["/app.js", "app.js"],
	["/editor.js", "editor.js"],
	["/icons.js", "icons.js"],
	["/notebook.svg", "notebook.svg"],
	["/leaf.svg", "../../src/icons/leafiber.svg"],
	["/avatar.jpeg", "../../src/assets/images/leafiber-avatar.jpeg"],
]);
const types = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpeg": "image/jpeg",
	".jpg": "image/jpeg",
	".gif": "image/gif",
	".avif": "image/avif",
	".webp": "image/webp",
};

function serve(res, file) {
	const bytes = readFileSync(file);
	res.setHeader("Content-Type", types[path.extname(file).toLowerCase()]);
	res.end(bytes);
}

async function readBody(req, upload) {
	const limit = upload ? 12 * 1024 * 1024 : 4 * 1024 * 1024;
	const chunks = [];
	let total = 0;
	for await (const chunk of req) {
		total += chunk.length;
		check(total <= limit, upload ? "每张图片最多 12 MB" : "文章内容过长", 413);
		chunks.push(chunk);
	}
	const buffer = Buffer.concat(chunks);
	if (upload) return buffer;
	try {
		const data = JSON.parse(buffer.toString());
		check(data && typeof data === "object" && !Array.isArray(data), "无效请求");
		return data;
	} catch {
		throw new StudioError("无效请求");
	}
}

export function createStudio(root = project) {
	const writes = {
		"/api/save": (data) => savePost(root, data),
		"/api/copy": (data) => savePost(root, data, true, true),
		"/api/status": ({ id, version, draft }) => {
			check(typeof draft === "boolean", "请选择文章状态");
			return savePost(root, { ...getPost(root, id), version }, draft);
		},
		"/api/trash": (data) => movePost(root, data, false),
		"/api/restore": (data) => movePost(root, data, true),
		"/api/review": (data) => safeReview(root, data),
		"/api/publish": (data) => publish(root, data),
	};
	// Serialize mutations, including asynchronous uploads and Git operations.
	let pending = Promise.resolve();
	return createServer(async (req, res) => {
		res.setHeader("Cache-Control", "no-store");
		res.setHeader("Content-Type", "application/json; charset=utf-8");
		res.setHeader("X-Content-Type-Options", "nosniff");
		res.setHeader("Referrer-Policy", "no-referrer");
		res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
		res.setHeader(
			"Content-Security-Policy",
			"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
		);
		try {
			const { host, origin } = req.headers;
			const port = req.socket.localPort;
			check(
				[`127.0.0.1:${port}`, `localhost:${port}`].includes(host),
				"仅限本机访问",
				403,
			);
			check(!origin || origin === `http://${host}`, "不接受跨站请求", 403);
			check(req.url.startsWith("/") && !req.url.startsWith("//"), "无效请求");
			const { pathname, searchParams: query } = new URL(
				req.url,
				`http://${host}`,
			);
			const id = query.get("id");
			if (req.method === "GET") {
				const asset = assets.get(pathname);
				if (asset)
					return serve(
						res,
						fileURLToPath(new URL(`ui/${asset}`, import.meta.url)),
					);
				if (pathname === "/api/download") {
					getPost(root, id);
					res.setHeader("Content-Disposition", "attachment");
					res.setHeader("Content-Type", "text/markdown; charset=utf-8");
					return res.end(readFileSync(fileFor(root, id)));
				}
				if (pathname === "/api/image")
					return serve(res, imageFile(root, id, query.get("src")));
				if (pathname === "/api/posts") {
					const term = (query.get("q") || "").trim().slice(0, 90);
					const posts = listPosts(root, false, term);
					const trash = listPosts(root, true, term);
					return res.end(JSON.stringify({ posts, trash }));
				}
				if (pathname === "/api/post")
					return res.end(
						JSON.stringify(getPost(root, id, query.get("trash") === "1")),
					);
				throw new StudioError("未找到资源", 404);
			}
			check(
				req.method === "POST" &&
					origin === `http://${host}` &&
					req.headers["x-leafiber-studio"] === "1",
				"仅接受本地写作台的操作",
				403,
			);
			const upload = pathname === "/api/upload";
			const data = await readBody(req, upload);
			if (pathname === "/api/preview") {
				const { html, cover } = preview(data);
				return res.end(JSON.stringify({ html, cover }));
			}
			check(upload || Object.hasOwn(writes, pathname), "未找到操作", 404);
			const result = pending.then(() =>
				upload ? uploadImage(root, id, data) : writes[pathname](data),
			);
			pending = result.catch(() => {});
			res.end(JSON.stringify(await result));
		} catch (error) {
			const known = error instanceof StudioError;
			if (!known) console.error(error);
			res.statusCode = known ? error.status : 500;
			res.end(
				JSON.stringify({
					error: known
						? error.message
						: "本地操作失败，请检查终端日志和文件权限",
				}),
			);
		}
	});
}

if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	const port = Number(process.env.STUDIO_PORT || 4322);
	const server = createStudio();
	server.on("error", (error) => {
		console.error(
			error.code === "EADDRINUSE"
				? `端口 ${port} 已被占用。可以设置 STUDIO_PORT 更换端口。`
				: error,
		);
		process.exitCode = 1;
	});
	server.listen(port, "127.0.0.1", () =>
		console.log(
			`Leafiber 写作台  http://127.0.0.1:${server.address().port}/  ·  Ctrl+C 停止`,
		),
	);
}
