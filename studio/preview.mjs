import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { check } from "./posts.mjs";

function imagePath(src) {
	try {
		return decodeURIComponent(src.split(/[?#]/)[0]);
	} catch {
		return "";
	}
}

// Preview untrusted Markdown as inert markup; never import user MDX or run its scripts.
export function preview({ body, id, image }) {
	check(typeof body === "string" && body.length <= 2097152, "正文过长");
	const images = new Set();
	function resolve(src) {
		if (!src || /^https?:\/\//i.test(src)) return src;
		const local = imagePath(src);
		if (!local || !id || local.startsWith("//") || local.includes(":"))
			return "";
		images.add(local);
		return `/api/image?${new URLSearchParams({ id, src: local })}`;
	}
	const cover = image === "api" ? "" : resolve(image);
	const html = sanitizeHtml(marked.parse(body, { async: false }), {
		allowedTags: [
			...sanitizeHtml.defaults.allowedTags,
			"img",
			"del",
			"s",
			"input",
			"details",
			"summary",
			"mark",
		],
		allowedAttributes: {
			a: ["href", "target", "rel", "title"],
			img: ["src", "alt", "title", "loading", "referrerpolicy"],
			input: ["type", "checked", "disabled"],
			td: ["align"],
			th: ["align"],
			ol: ["start"],
		},
		allowProtocolRelative: false,
		allowedSchemes: ["http", "https", "mailto"],
		transformTags: {
			img: (_, a) => ({
				tagName: "img",
				attribs: {
					...a,
					src: resolve(a.src) || "",
					loading: "lazy",
					referrerpolicy: "no-referrer",
				},
			}),
			a: (_, a) => ({
				tagName: "a",
				attribs: { ...a, target: "_blank", rel: "noreferrer noopener" },
			}),
			input: (_, a) => ({
				tagName: "input",
				attribs: {
					type: "checkbox",
					disabled: "",
					...("checked" in a ? { checked: "" } : {}),
				},
			}),
		},
	});
	return { html, cover, images: [...images] };
}
