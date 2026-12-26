import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import {
	check,
	digest,
	fileFor,
	getPost,
	imageFile,
	StudioError,
	savePost,
} from "./posts.mjs";
import { preview } from "./preview.mjs";

const run = promisify(execFile);
async function git(root, ...args) {
	const { stdout } = await run("git", ["--literal-pathspecs", ...args], {
		cwd: root,
		timeout: 45000,
		env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
	});
	return stdout.trimEnd();
}

function relative(root, file) {
	return path.relative(root, file).split(path.sep).join("/");
}

// No fetch or push during review. Never stage the whole worktree, even on first use.
export async function review(root, input) {
	const post = getPost(root, input.id);
	check(post.version === input.version, "文章已被修改，请重新打开", 409);
	check(
		post.title.trim() && post.title !== "未命名文章" && post.body.trim(),
		"请先填好标题和正文",
	);
	const images = preview(post).images.map((src) =>
		relative(root, imageFile(root, post.id, src)),
	);
	const main = relative(root, fileFor(root, post.id));
	const files = [...new Set([main, ...images])];
	const plan = { files, target: "origin/main", reason: "" };
	try {
		const url = await git(root, "remote", "get-url", "--push", "origin");
		const match = url.match(/github\.com[:/]([\w.-]+\/[\w.-]+)$/i);
		if (match) plan.target = `${match[1].replace(/\.git$/, "")} · main`;
		if ((await git(root, "branch", "--show-current")) !== "main") {
			return {
				...plan,
				reason: "GitHub 发布使用 main 分支。当前可先保存到本地。",
			};
		}
		const head = await git(root, "rev-parse", "HEAD");
		const upstream = await git(
			root,
			"rev-parse",
			"--verify",
			"origin/main",
		).catch(() => null);
		if (!upstream) {
			return {
				...plan,
				reason:
					"首次上线请先推送已配置好的站点到 origin/main。单篇发布只提交文章和配图，无法带上你对模板的修改。",
			};
		}
		if (head !== upstream) {
			const parent = await git(root, "rev-parse", "HEAD^").catch(() => null);
			const last = await git(root, "log", "-1", "--format=%B");
			if (upstream !== parent || !last.endsWith(`Leafiber-Post: ${main}`)) {
				return {
					...plan,
					reason:
						"本地 main 与 origin/main 尚未同步，请先在 Git 中核对其他提交。",
				};
			}
			plan.retry = true;
		}
		const staged = await git(
			root,
			"diff",
			"--cached",
			"--name-only",
			"--",
			...files,
		);
		if (staged)
			return {
				...plan,
				reason: "本文或配图已有暂存的修改，请先在 Git 中处理这些文件。",
			};
		const digests = files.map((file) =>
			digest(readFileSync(path.join(root, file))),
		);
		return {
			...plan,
			token: digest(JSON.stringify({ files, digests, head, url, upstream })),
		};
	} catch {
		return {
			...plan,
			reason: "暂时无法读取 Git 仓库。请检查 main 分支和 origin 远程地址。",
		};
	}
}

export async function publish(root, input) {
	const plan = await review(root, input);
	check(
		plan.token && plan.token === input.token,
		plan.reason || "待发布内容已变化，请重新确认",
		409,
	);
	const article = getPost(root, input.id);
	check(article.version === input.version, "文章内容已变化，请重新确认", 409);
	const post = article.draft ? savePost(root, article, false) : article;
	const { files } = plan;
	try {
		if (
			await git(
				root,
				"status",
				"--porcelain",
				"--untracked-files=all",
				"--",
				...files,
			)
		) {
			await git(root, "add", "--", ...files);
			await git(
				root,
				"commit",
				"--only",
				"-m",
				`feat: publish ${post.title.split(/\r?\n/)[0]}`,
				"-m",
				`Leafiber-Post: ${files[0]}`,
				"--",
				...files,
			);
		} else if (!plan.retry)
			return { post, message: "本文已与本地记录的 origin/main 一致" };
	} catch {
		return {
			post,
			error:
				"已保存本地正稿，Git 提交失败。请检查 Git 身份、暂存区及忽略规则。",
		};
	}
	try {
		await git(root, "push", "origin", "HEAD:refs/heads/main");
	} catch {
		return {
			post,
			error:
				"已在本地提交，但推送未确认。请检查网络、Git 权限和远程分支后重试。",
		};
	}
	return {
		post,
		message: "已推送到 origin/main，可在 GitHub Actions 查看构建及部署状态",
	};
}

export async function safeReview(root, input) {
	try {
		return await review(root, input);
	} catch (error) {
		if (error instanceof StudioError && error.status === 404)
			return { files: [], reason: error.message };
		throw error;
	}
}
