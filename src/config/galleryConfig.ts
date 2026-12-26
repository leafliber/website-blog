import type { GalleryConfig } from "@/types/galleryConfig";

// 相册配置
export const galleryConfig: GalleryConfig = {
	// 每个相册需填写 id 和 name，图片放在 public/gallery/<id>/ 下。
	// 未指定 cover 时，优先使用 cover.*，其次使用第一张图片。
	albums: [],

	// 瀑布流最小列宽(px)，浏览器根据容器宽度自动计算列数，默认 240
	// 值越小列数越多，值越大列数越少
	columnWidth: 240,
};
