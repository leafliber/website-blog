import { icon } from "./icons.js";
export const $ = (selector) => document.querySelector(selector);
const body = $("#body");
const title = $("#title");
const shell = $("#shell");
const small = matchMedia("(max-width:760px)");
const overlay = matchMedia("(max-width:1060px)");
let toastTimer;
export function toast(message) {
	clearTimeout(toastTimer);
	const node = $("#toast");
	node.textContent = message;
	node.hidden = false;
	toastTimer = setTimeout(() => {
		node.hidden = true;
	}, 3600);
}

export async function api(route, data) {
	const file = data instanceof File;
	const response = await fetch(
		`/api/${route}`,
		data === undefined
			? {}
			: {
					method: "POST",
					headers: {
						"X-Leafiber-Studio": "1",
						"Content-Type": file ? data.type : "application/json",
					},
					body: file ? data : JSON.stringify(data),
				},
	);
	const result = await response.json();
	if (!response.ok)
		throw Object.assign(new Error(result.error), { status: response.status });
	return result;
}

export function openLibrary(open) {
	if (overlay.matches) shell.classList.toggle("open", open);
	else shell.classList.toggle("collapsed", !open);
	resizeTitle();
}

export function mode(view) {
	const current = small.matches && view === "split" ? "edit" : view;
	shell.dataset.mode = current;
	for (const button of document.querySelectorAll(".modes button")) {
		button.setAttribute(
			"aria-pressed",
			String(button.dataset.mode === current),
		);
	}
	resizeTitle();
}
export function editMode() {
	if (shell.dataset.mode === "preview") mode(small.matches ? "edit" : "split");
}

function resizeTitle() {
	title.style.height = "auto";
	title.style.height = `${title.scrollHeight}px`;
}
title.onkeydown = (event) => {
	if (event.key === "Enter" && !event.isComposing) {
		event.preventDefault();
		body.focus();
	}
};
window.addEventListener("resize", resizeTitle);
small.onchange = () => mode(small.matches ? "edit" : "split");
overlay.onchange = () => shell.classList.remove("open");
mode("split");
for (const button of document.querySelectorAll(".modes button")) {
	button.onclick = () => mode(button.dataset.mode);
}
$("#toggleLibrary").onclick = () =>
	openLibrary(
		overlay.matches
			? !shell.classList.contains("open")
			: shell.classList.contains("collapsed"),
	);
$("#shade").onclick = $("#closeLibrary").onclick = () => openLibrary(false);

function focusMode(enabled) {
	shell.dataset.focus = enabled;
	$("#focusMode").replaceChildren(icon(enabled ? "collapse" : "expand"));
	if (enabled) mode("edit");
	else mode("split");
}
$("#focusMode").onclick = () => focusMode(shell.dataset.focus !== "true");
document.addEventListener("keydown", (e) => {
	if (e.key === "Escape" && !$("dialog[open]")) {
		if (shell.dataset.focus === "true") focusMode(false);
		shell.classList.remove("open");
	}
});

function insert(text, start, end) {
	body.focus();
	body.setSelectionRange(start, end);
	if (!document.execCommand("insertText", false, text)) {
		body.setRangeText(text, start, end, "end");
		body.dispatchEvent(new Event("input"));
	}
}
export function addImage(path, name) {
	const label =
		name.replace(/\.[^.]+$/, "").replace(/[[\]\r\n]/g, "") || "图片";
	const prefix = body.value.slice(0, body.selectionStart);
	const lead =
		!prefix || prefix.endsWith("\n\n")
			? ""
			: prefix.endsWith("\n")
				? "\n"
				: "\n\n";
	insert(
		`${lead}![${label}](${path})\n`,
		body.selectionStart,
		body.selectionEnd,
	);
}
export function format(action) {
	editMode();
	const start = body.selectionStart;
	const end = body.selectionEnd;
	const selected = body.value.slice(start, end);
	const inline = {
		bold: ["**", "加粗文字", "**"],
		italic: ["*", "斜体文字", "*"],
		strike: ["~~", "删除线", "~~"],
		link: ["[", "链接文字", "](https://)"],
		code: selected.includes("\n")
			? ["```\n", "代码", "\n```"]
			: ["`", "代码", "`"],
	};
	if (action === "rule") {
		insert("\n\n---\n\n", start, end);
		return;
	}
	if (action in inline) {
		const [before, placeholder, after] = inline[action];
		const text = selected || placeholder;
		insert(before + text + after, start, end);
		if (action === "link" && selected)
			body.setSelectionRange(
				start + selected.length + 3,
				start + selected.length + 11,
			);
		else
			body.setSelectionRange(
				start + before.length,
				start + before.length + text.length,
			);
		return;
	}
	const pos = body.value.lastIndexOf("\n", start - 1) + 1;
	const block = body.value.slice(pos, end);
	const lines = block
		.split("\n")
		.map((line, i) => {
			const prefix = {
				quote: "> ",
				bullet: "- ",
				number: `${i + 1}. `,
				task: "- [ ] ",
				h1: "# ",
				h2: "## ",
				h3: "### ",
				text: "",
			}[action];
			return (
				prefix + line.replace(/^(?:#{1,6} |[-*] (?:\[[ x]\] )?|\d+\. |> )/, "")
			);
		})
		.join("\n");
	insert(lines, pos, end);
}
$("#format").onclick = (event) => {
	const button = event.target.closest("[data-format]");
	if (!button) return;
	$("#headings").hidePopover();
	format(button.dataset.format);
};

let timer;
let revision = 0;
export function draw(post) {
	resizeTitle();
	const words = post.body
		.replace(/\]\([^)]*\)/g, "]")
		.match(
			/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Script=Latin}\p{N}_]+|\p{L}/gu,
		);
	const n = words?.length || 0;
	$("#count").textContent = `${n.toLocaleString()} 字`;
	$("#duration").textContent = `阅读约 ${Math.ceil(n / 350)} 分钟`;
	const stamp = post.published.replaceAll("-", "/");
	$("[data-setting=date] span").textContent = stamp;
	$("[data-setting=category] span").textContent = post.category || "选择分类";
	$("[data-setting=tags] span").textContent =
		post.tags.join("、") || "添加标签";
	$("#state").textContent = post.draft ? "草稿" : "正稿";
	$("#state").classList.toggle("ready", !post.draft);
	$("#sitePreview").href =
		"http://127.0.0.1:4321/" +
		(post.id
			? `posts/${post.slug.split("/").map(encodeURIComponent).join("/")}/`
			: "");
	$("#coverButton span").textContent = post.image ? "编辑封面" : "添加封面";
	const empty = !post.title && !post.body && !post.image;
	$("#emptyPreview").hidden = !empty;
	$("article").hidden = empty;
	$("#previewTitle").textContent = post.title;
	$("#previewMeta").textContent = [
		"Leafiber",
		stamp,
		post.category,
		...post.tags.map((t) => `#${t}`),
	]
		.filter(Boolean)
		.join("　·　");
	const seq = ++revision;
	clearTimeout(timer);
	if (!post.image) {
		$("#coverFrame").hidden = true;
		$("#previewCover").hidden = true;
	}
	if (empty) {
		$("#rendered").replaceChildren();
		return;
	}
	timer = setTimeout(async () => {
		try {
			const { html, cover } = await api("preview", {
				id: post.id,
				body: post.body,
				image: post.image,
			});
			if (seq !== revision) return;
			for (const selector of ["#coverImg", "#previewCover"]) {
				const img = $(selector);
				if (cover && img.getAttribute("src") !== cover) img.src = cover;
			}
			$("#coverFrame").hidden = $("#previewCover").hidden = !cover;
			// Only HTML produced by the server's Markdown sanitizer is inserted.
			$("#rendered").innerHTML = html;
		} catch (err) {
			if (seq === revision)
				$("#rendered").textContent = `预览失败，${err.message}`;
		}
	}, 140);
}

const reading = $("#reading");
let syncing = false;
function sync(from, to) {
	if (syncing || !$("#sync").checked || shell.dataset.mode !== "split") return;
	syncing = true;
	const fraction =
		from.scrollTop / Math.max(1, from.scrollHeight - from.clientHeight);
	to.scrollTop = fraction * Math.max(0, to.scrollHeight - to.clientHeight);
	requestAnimationFrame(() => {
		syncing = false;
	});
}
body.onscroll = () => sync(body, reading);
reading.onscroll = () => sync(reading, body);
