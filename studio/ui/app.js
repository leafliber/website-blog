import {
	$,
	addImage,
	api,
	draw,
	editMode,
	format,
	openLibrary,
	toast,
} from "./editor.js";
import { icon } from "./icons.js";

let all = [];
let trash = [];
let filter = "all";
let sortByName = false;
let active;
let dirty = false;
let conflict = false;
let saving;
let autosave;
let uploading = 0;
let loading = 0;
let composing = false;
let processing = false;
const sessionKey = "leafiber.currentPost";
const body = $("#body");
const title = $("#title");
const dialog = $("#prompt");
const drawer = $("#options");
const phone = matchMedia("(max-width:1060px)");
const pathQuery = (id) => new URLSearchParams({ id });
const ref = () => ({ id: active.id, version: active.version });
function fresh() {
	const now = new Date();
	const today = new Date(now - now.getTimezoneOffset() * 60000)
		.toISOString()
		.slice(0, 10);
	return {
		id: "",
		slug: "",
		title: "",
		body: "",
		draft: true,
		published: today,
		category: "",
		description: "",
		tags: [],
		image: "",
	};
}

const el = (tag, text, cls) => {
	const item = document.createElement(tag);
	if (cls) item.className = cls;
	if (text) item.textContent = text;
	return item;
};
function status(name, text, cls = "") {
	const button = $("#save");
	button.className = `quiet ${cls}`;
	button.replaceChildren(icon(name), el("span", text));
	button.title = `${text} · 保存到本地 ⌘ S`;
}
function failure(err) {
	const popup = $("dialog[open]");
	if (popup) {
		popup.querySelector(".problem")?.remove();
		const msg = el("p", err.message, "problem alert");
		popup.querySelector("footer").before(msg);
	} else toast(err.message);
}
const run =
	(fn) =>
	async (...args) => {
		try {
			await fn(...args);
		} catch (err) {
			failure(err);
		}
	};
function modal(heading, children, actions) {
	$("#promptTitle").textContent = heading;
	dialog.querySelector(".problem")?.remove();
	$("#promptContent").replaceChildren(...children);
	const buttons = actions.map(([name, fn, cls = "solid"]) => {
		const button = el("button", name, cls);
		button.onclick = run(async () => {
			processing = true;
			dialog.querySelector("[data-close]").disabled = true;
			for (const b of buttons) b.disabled = true;
			if (name === "发布到 GitHub") button.textContent = "推送中…";
			try {
				if (fn) await fn();
				dialog.close();
			} finally {
				processing = false;
				dialog.querySelector("[data-close]").disabled = false;
				button.textContent = name;
				for (const b of buttons) b.disabled = false;
			}
		});
		return button;
	});
	$("#actions").replaceChildren(...buttons);
	dialog.showModal();
}
dialog.oncancel = (event) => {
	if (processing) event.preventDefault();
};
for (const button of document.querySelectorAll("[data-close]")) {
	button.onclick = () => button.closest("dialog").close();
}
function showPost(post) {
	active = post;
	sessionStorage.setItem(sessionKey, post.id);
	conflict = dirty = false;
	$("#notice").hidden = true;
	title.value = post.title;
	body.value = post.body;
	body.scrollTop = $("#reading").scrollTop = 0;
	$("#rendered").replaceChildren();
	document.title = `${post.title || "新文章"} · Leafiber 写作台`;
	active.id ? status("cloud", "已保存", "done") : status("cloud", "自动保存");
	$("#remove").disabled = $("#download").disabled = !post.id;
	draw(post);
	renderList();
}

function renderList() {
	const categories = [
		...new Set(all.map((post) => post.category).filter(Boolean)),
	].sort((a, b) => a.localeCompare(b, "zh"));
	$("#categories").replaceChildren(...categories.map((c) => new Option(c, c)));
	const category = $("#categoryFilter");
	const before = category.value;
	category.replaceChildren(
		new Option("全部分类", ""),
		...categories.map((c) => new Option(c, c)),
	);
	category.value = categories.includes(before) ? before : "";
	category.parentNode.hidden = filter === "trash" || categories.length === 0;
	const groups = {
		all,
		draft: all.filter((p) => p.draft),
		ready: all.filter((p) => !p.draft && !p.error),
		trash,
	};
	for (const button of document.querySelectorAll("[data-filter]")) {
		const key = button.dataset.filter;
		button.setAttribute("aria-pressed", String(filter === key));
		button.querySelector("span").textContent = groups[key].length;
	}
	const word = $("#search").value.trim().toLowerCase();
	const rows = groups[filter].filter(
		(p) =>
			(filter === "trash" ||
				!category.value ||
				p.category === category.value) &&
			[p.title, p.id, p.description, p.category, ...p.tags, p.excerpt]
				.join(" ")
				.toLowerCase()
				.includes(word),
	);
	if (sortByName) rows.sort((a, b) => a.title.localeCompare(b.title, "zh"));
	$("#listTitle").textContent = word
		? "搜索结果"
		: sortByName
			? "按标题排列"
			: filter === "trash"
				? "回收站"
				: "最近编辑";
	const list = $("#posts");
	list.replaceChildren();
	if (!rows.length) {
		const empty = el("div", "", "blank-list");
		empty.append(
			icon(word ? "search" : filter === "trash" ? "trash" : "file"),
			el(
				"span",
				word || category.value
					? "没有匹配的文章"
					: {
							all: "暂无文章",
							draft: "暂无草稿",
							ready: "暂无正稿",
							trash: "回收站为空",
						}[filter],
			),
		);
		list.append(empty);
	}
	for (const post of rows) {
		const button = el("button", "", "post");
		button.title = post.id;
		button.classList.toggle("current", active.id === post.id && !post.trash);
		button.append(
			el("strong", post.title || "未命名文章"),
			el("p", post.error || post.description || post.excerpt),
		);
		const meta = el("small");
		meta.append(
			el(
				"span",
				post.error
					? "异常"
					: post.trash
						? "已移除"
						: post.draft
							? "草稿"
							: "正稿",
				post.draft ? "mini draft" : "mini",
			),
			el("span", post.published),
			el("span", post.category),
		);
		button.append(meta);
		button.onclick = run(async () => {
			if (post.error) throw Error(`${post.error} · ${post.id}`);
			if (post.trash) return restore(post);
			await switchTo(post.id);
		});
		list.append(button);
	}
}
async function refresh() {
	const seq = ++loading;
	const data = await api(
		`posts?${new URLSearchParams({ q: $("#search").value })}`,
	);
	if (loading !== seq) return;
	all = data.posts;
	trash = data.trash;
	renderList();
}
function resetFilters() {
	filter = "all";
	$("#search").value = $("#categoryFilter").value = "";
}
function changed() {
	dirty = true;
	status("pen", "待保存");
	draw(active);
	clearTimeout(autosave);
	if (!conflict && !composing)
		autosave = setTimeout(
			run(() => flush()),
			900,
		);
}
function updateRow(post) {
	all = all.filter((p) => p.id !== post.id);
	all.unshift({
		...post,
		excerpt: post.body.replace(/\s+/g, " ").slice(0, 120),
	});
	renderList();
}

// Only one disk write at a time. If the next keystroke arrives mid-write,
// keep its text and carry the returned version forward into the next save.
async function persist() {
	while (dirty) {
		dirty = false;
		status("cloud", "保存中…");
		const snapshot = { ...active };
		try {
			const saved = await api("save", snapshot);
			active.id = saved.id;
			sessionStorage.setItem(sessionKey, saved.id);
			active.version = saved.version;
			if (active.slug === snapshot.slug) active.slug = saved.slug;
			$("#remove").disabled = $("#download").disabled = false;
			document.title = `${saved.title} · Leafiber 写作台`;
			updateRow(saved);
			draw(active);
			status("cloud", "已保存", "done");
		} catch (err) {
			dirty = true;
			status("alert", "未保存", "error");
			if (err.status === 409 || err.status === 404) {
				conflict = true;
				$("#notice").hidden = false;
				$("#notice span").textContent = err.message;
			}
			throw err;
		}
	}
}
async function flush(force = false) {
	clearTimeout(autosave);
	if (conflict) throw Error("请先处理文件冲突");
	if (force && !active.id && !saving) dirty = true;
	if (saving) await saving;
	if (dirty) {
		saving = persist().finally(() => {
			saving = null;
		});
		await saving;
	}
}
async function switchTo(id) {
	if (uploading) throw Error("请等图片上传完成");
	await flush();
	const post = id ? await api(`post?${pathQuery(id)}`) : fresh();
	if (dirty || saving) throw Error("正在保存，请稍后再切换");
	showPost(post);
	if (phone.matches) openLibrary(false);
	editMode();
	if (!id) title.focus();
}

title.oninput = () => {
	active.title = title.value.replace(/[\r\n]+/g, " ");
	changed();
};
body.oninput = () => {
	active.body = body.value;
	changed();
};
for (const field of [title, body]) {
	field.addEventListener("compositionstart", () => {
		composing = true;
		clearTimeout(autosave);
	});
	field.addEventListener("compositionend", () => {
		composing = false;
		if (dirty) changed();
	});
}
window.addEventListener("beforeunload", (e) => {
	if (!dirty && !saving && !uploading && !processing) return;
	e.preventDefault();
	e.returnValue = true;
});
document.addEventListener("visibilitychange", () => {
	if (document.hidden && dirty && !conflict) run(() => flush())();
});
$("#new").onclick = run(async () => {
	await switchTo();
	resetFilters();
	renderList();
});
$("#save").onclick = run(async () => {
	if (!dirty && !active.id && !saving) {
		title.focus();
		return toast("先写下标题或正文");
	}
	await flush();
	toast("已保存到本地");
});
$("#reloadPost").onclick = () =>
	modal(
		"重新读取文章？",
		[el("p", "当前未保存的内容会被磁盘上的版本替换。")],
		[
			["取消", null, "outline"],
			[
				"重新读取",
				async () => showPost(await api(`post?${pathQuery(active.id)}`)),
			],
		],
	);
$("#copyPost").onclick = run(async () => {
	const copy = {
		...active,
		title: `${active.title || "未命名文章"} 副本`,
	};
	const saved = await api("copy", copy);
	showPost(saved);
	await refresh();
	toast("已另存为草稿");
});
$("#refresh").onclick = run(async () => {
	await refresh();
	toast("列表已刷新");
});
$("#sort").onclick = () => {
	sortByName = !sortByName;
	renderList();
};
let searchTimer;
$("#search").oninput = () => {
	renderList();
	clearTimeout(searchTimer);
	searchTimer = setTimeout(run(refresh), 220);
};
$("#categoryFilter").onchange = renderList;
for (const button of document.querySelectorAll("[data-filter]")) {
	button.onclick = () => {
		filter = button.dataset.filter;
		renderList();
	};
}
function settings(field) {
	drawer.querySelector(".problem")?.remove();
	$("#date").value = active.published;
	for (const key of ["category", "description", "image", "slug"])
		$(`#${key}`).value = active[key];
	$("#tags").value = active.tags.join(", ");
	$("#filePath").textContent = active.id
		? `src/content/posts/${active.id}`
		: "创建文章后会自动分配文件夹";
	$("#pathHint").textContent = `/posts/${active.slug || "…"}/`;
	drawer.showModal();
	if (field) $(`#${field}`).focus();
}
$("#slug").oninput = (e) => {
	$("#pathHint").textContent = `/posts/${e.target.value.trim() || "…"}/`;
};
$("#settings").onclick = () => settings();
for (const button of document.querySelectorAll("[data-setting]"))
	button.onclick = () => settings(button.dataset.setting);
$("#optionsForm").onsubmit = run(async (event) => {
	event.preventDefault();
	if (uploading) throw Error("请先等待图片上传完成");
	await flush();
	const input = {
		...active,
		published: $("#date").value,
		tags: $("#tags")
			.value.split(/[,，、]/)
			.map((t) => t.trim())
			.filter(Boolean),
	};
	for (const key of ["category", "description", "image", "slug"])
		input[key] = $(`#${key}`).value.trim();
	if (
		input.image &&
		!input.image.startsWith("https://") &&
		input.image !== "api" &&
		!/\.(?:jpe?g|png|gif|webp|avif)$/i.test(input.image)
	)
		throw Error("请输入本地图片路径或 HTTPS 网址");
	const submit = event.target.querySelector("[type=submit]");
	submit.disabled = true;
	try {
		const saved = await api("save", input);
		showPost(saved);
		updateRow(saved);
		drawer.close();
		toast("文章设置已保存");
	} finally {
		submit.disabled = false;
	}
});

async function upload(files, cover = false) {
	const list = Array.from(files);
	if (!list.length) return;
	if (uploading) throw Error("图片正在上传");
	uploading++;
	try {
		for (const file of list) {
			if (file.size > 12 * 1024 * 1024) throw Error("每张图片最多 12 MB");
			if (!/^image\/(?:png|jpeg|gif|webp|avif)$/i.test(file.type))
				throw Error("请选择 PNG、JPEG、GIF、WebP 或 AVIF 图片");
			await flush(true);
			const { src } = await api(`upload?${pathQuery(active.id)}`, file);
			if (cover) {
				if (drawer.open) $("#image").value = src;
				else {
					active.image = src;
					changed();
				}
				break;
			}
			addImage(src, file.name);
		}
		await flush();
		if (!drawer.open) toast(cover ? "封面已添加" : "图片已插入");
	} finally {
		uploading--;
	}
}
$("#inlineImage").onclick = () => $("#images").click();
$("#coverButton").onclick = () =>
	active.image ? settings("image") : $("#coverFile").click();
$("#coverFrame").onclick = () => settings("image");
$("#uploadCover").onclick = () => $("#coverFile").click();
for (const input of [$("#images"), $("#coverFile")]) {
	input.onchange = run(async () => {
		const files = Array.from(input.files);
		input.value = "";
		await upload(files, input.id === "coverFile");
	});
}
body.onpaste = run(async (e) => {
	if (!e.clipboardData.files.length) return;
	e.preventDefault();
	await upload(e.clipboardData.files);
});
for (const zone of [$("#editor"), $("#coverDrop")]) {
	const isCover = zone.id === "coverDrop";
	function highlight(on) {
		if (isCover) zone.classList.toggle("over", on);
		else $("#drop").hidden = !on;
	}
	zone.ondragover = (e) => {
		if (!e.dataTransfer.types.includes("Files")) return;
		e.preventDefault();
		highlight(true);
	};
	zone.ondragleave = (e) => {
		if (!zone.contains(e.relatedTarget)) highlight(false);
	};
	zone.ondrop = run(async (e) => {
		if (!e.dataTransfer.files.length) return;
		e.preventDefault();
		highlight(false);
		await upload(e.dataTransfer.files, isCover);
	});
}

function requireContent() {
	if (
		!active.title.trim() ||
		active.title === "未命名文章" ||
		!active.body.trim()
	) {
		editMode();
		(active.title.trim() ? body : title).focus();
		throw Error("请先填写文章标题和正文");
	}
}
async function changeStatus(draft) {
	const post = await api("status", { ...ref(), draft });
	active = post;
	updateRow(post);
	draw(post);
	toast(draft ? "已转为本地草稿" : "已保存本地正稿，尚未推送");
}
$("#state").onclick = run(async () => {
	if (active.draft) return $("#publish").click();
	await flush();
	modal(
		"转为草稿？",
		[el("p", "正式构建将不再包含这篇文章。线上版本要到下一次发布后才会更新。")],
		[
			["取消", null, "outline"],
			["转为草稿", () => changeStatus(true)],
		],
	);
});
$("#publish").onclick = run(async () => {
	if (uploading) throw Error("图片正在上传");
	requireContent();
	await flush();
	const version = ref();
	const plan = await api("review", version);
	if (
		dirty ||
		saving ||
		version.id !== active.id ||
		version.version !== active.version
	)
		throw Error("文章有新的修改，请重新检查");
	const content = [el("b", active.title)];
	if (active.draft)
		content.push(
			el(
				"p",
				"设为正稿后，这篇文章会进入下一次正式构建。仅保存本地正稿不会推送到 GitHub。",
			),
		);
	const actions = [["取消", null, "outline"]];
	if (active.draft)
		actions.push([
			"本地转正稿",
			() => changeStatus(false),
			plan.reason ? "solid" : "outline",
		]);
	if (plan.reason) {
		content.push(el("p", plan.reason, "alert"));
	} else {
		content.push(
			el(
				"p",
				"确认后会将本文保存为正稿，提交并推送到 " +
					plan.target +
					"。Cloudflare 会自动构建，成功后更新线上博客。",
			),
		);
		const files = el("ul");
		for (const path of plan.files) files.append(el("li", path));
		content.push(el("small", "本次涉及的文件"), files);
		if (plan.retry)
			content.push(el("p", "将同时重试推送上次未同步的本文提交。", "alert"));
		actions.push([
			"发布到 GitHub",
			async () => {
				const result = await api("publish", { ...version, token: plan.token });
				active = result.post;
				updateRow(active);
				draw(active);
				if (result.error) throw Error(result.error);
				toast(result.message);
			},
		]);
	}
	modal("发布文章", content, actions);
});
function restore(post) {
	modal(
		"恢复文章？",
		[el("p", `将「${post.title}」放回原来的文件夹，保留原有文章状态。`)],
		[
			["取消", null, "outline"],
			[
				"恢复",
				async () => {
					await flush();
					const saved = await api("restore", {
						id: post.id,
						version: post.version,
					});
					resetFilters();
					await refresh();
					showPost(saved);
					if (phone.matches) openLibrary(false);
					toast("已恢复文章");
				},
			],
		],
	);
}
$("#remove").onclick = run(async () => {
	if (uploading) throw Error("图片正在上传");
	await flush();
	modal(
		"移到回收站？",
		[
			el(
				"p",
				"「" +
					active.title +
					"」将移至本地回收站。配图保留在原目录，文章可随时恢复。此操作不会推送到 GitHub。",
			),
		],
		[
			["取消", null, "outline"],
			[
				"移到回收站",
				async () => {
					await api("trash", ref());
					showPost(fresh());
					await refresh();
					toast("已移到回收站");
				},
				"solid danger",
			],
		],
	);
});
$("#download").onclick = run(async () => {
	await flush();
	const a = el("a");
	a.href = `/api/download?${pathQuery(active.id)}`;
	a.download = `${active.slug.split("/").pop()}.${active.id.split(".").pop()}`;
	a.click();
});
$("#shortcuts").onclick = () => {
	const keys = el("div", "", "keys");
	for (const [name, key] of [
		["新建文章", "⌥ N"],
		["搜索文章", "⌘ K"],
		["保存文章", "⌘ S"],
		["加粗 / 斜体", "⌘ B / ⌘ I"],
		["选择图片", "⌘ ⇧ I"],
		["退出专注模式", "Esc"],
	]) {
		keys.append(el("span", name), el("kbd", key));
	}
	modal(
		"键盘快捷键",
		[keys, el("small", "Windows 和 Linux 使用 Ctrl 代替 ⌘，使用 Alt 代替 ⌥。")],
		[["知道了"]],
	);
};
$("#moreMenu").addEventListener("click", () => $("#moreMenu").hidePopover());
$("#sitePreview").onclick = run(async (e) => {
	if (!active.id && !dirty && !saving) return;
	e.preventDefault();
	await flush();
	window.open($("#sitePreview").href, "_blank", "noopener,noreferrer");
});
document.addEventListener("keydown", (e) => {
	if (e.isComposing || $("dialog[open]")) return;
	if (e.altKey && e.code === "KeyN") {
		e.preventDefault();
		$("#new").click();
		return;
	}
	if (!e.ctrlKey && !e.metaKey) return;
	const key = e.key.toLowerCase();
	if (key === "s") {
		e.preventDefault();
		$("#save").click();
	} else if (key === "k") {
		e.preventDefault();
		if ($("#shell").dataset.focus === "true") $("#focusMode").click();
		openLibrary(true);
		$("#search").focus();
	} else if (e.target === body && ["b", "i"].includes(key)) {
		e.preventDefault();
		if (e.shiftKey && key === "i") $("#inlineImage").click();
		else format(key === "b" ? "bold" : "italic");
	}
});
const previous = sessionStorage.getItem(sessionKey);
showPost(fresh());
refresh()
	.then(async () => {
		if (!previous || !all.some((post) => post.id === previous && !post.error))
			return;
		const post = await api(`post?${pathQuery(previous)}`);
		if (!active.id && !dirty && !saving) showPost(post);
	})
	.catch(failure);
