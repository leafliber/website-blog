import { visit } from "unist-util-visit";
import { url } from "../utils/url-utils";

/**
 * 为站内链接和图片补上部署子路径，为外部链接添加新窗口属性。
 *
 * @param {Object} options
 * @param {string} [options.siteUrl] - 站点URL，用于判断是否为内部链接
 * @param {string} [options.base] - 站点子路径
 * @returns {Function} rehype transformer
 */
export default function rehypeExternalLinks(options = {}) {
	const siteUrl = options.siteUrl || "";
	let siteHost = "";
	try {
		siteHost = new URL(siteUrl).host;
	} catch (_e) {
		/* ignore */
	}

	return (tree) => {
		visit(tree, "element", (node) => {
			if (options.base && node.properties) {
				for (const attr of ["href", "src", "poster"]) {
					const value = node.properties[attr];
					if (typeof value === "string" && value.startsWith("/")) {
						node.properties[attr] = url(value, options.base);
					}
				}
			}
			if (node.tagName !== "a") return;

			const href = node.properties?.href;
			if (typeof href !== "string") return;

			// 只处理 http/https 绝对链接
			if (!href.startsWith("http://") && !href.startsWith("https://")) return;

			// 跳过本站链接
			if (siteHost) {
				try {
					if (new URL(href).host === siteHost) return;
				} catch (_e) {
					/* ignore */
				}
			}

			node.properties.target = "_blank";
			node.properties.rel = "noopener noreferrer";
		});
	};
}
