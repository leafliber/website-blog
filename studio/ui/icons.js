// Shared stroke icons for the writing controls.
const paths = {
	plus: "M12 5v14M5 12h14",
	close: "m6 6 12 12M6 18 18 6",
	search: "M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 1 0 0 15Zm5.5-2 5 5",
	files:
		"M7 3h12a2 2 0 0 1 2 2v12H9a2 2 0 0 1-2-2zM3 7v12a2 2 0 0 0 2 2h12M11 8h6m-6 4h4",
	draft:
		"M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M10 14l1-4 8-8 3 3-8 8z",
	checkFile:
		"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6m-12 6 3 3 5-5",
	file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8m-8 4h5",
	folder:
		"M3 7v12a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a2 2 0 0 0-2-2h-7l-2-2H5a2 2 0 0 0-2 2zm0 3h18",
	down: "m6 9 6 6 6-6",
	refresh:
		"M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5m-4 5a8 8 0 0 0 14 4l3-3m0 5v-5h-5",
	sort: "M8 6h13M8 11h9m-9 5h5M4 4v16m-3-3 3 3 3-3",
	trash:
		"M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7",
	external:
		"M14 3h7v7m0-7L10 14m0-9H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5",
	sidebar:
		"M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M9 4v16",
	split:
		"M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2m7 0v16",
	pen: "m4 15 12-12a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zM14 5l5 5",
	cloud:
		"M6 19a5 5 0 1 1 .2-10A6 6 0 0 1 18 10a4.5 4.5 0 1 1 .5 9ZM9 13l2 2 4-4",
	check: "m5 12 4 4 10-10",
	alert: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20Zm0 5v6m0 4v.2",
	eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 1 0 0 6Z",
	settings:
		"M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0zm8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0zm-6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0z",
	send: "m21 3-7 18-4-8-8-4zM10 13 21 3",
	more: "M5 12h.1M12 12h.1M19 12h.1",
	keyboard:
		"M2 5h20v14H2zm4 4h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8",
	download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
	bold: "M6 4h7a4 4 0 0 1 0 8H6zm0 8h9a4 4 0 0 1 0 8H6z",
	italic: "M10 4h9M5 20h9m1-16L9 20",
	strike:
		"M18 7c0-5-11-5-11 0 0 2 1 3 3 3.5M4 12h16m-5 1c5 2 3 7-3 7-3 0-6-1-6-4",
	quote: "M4 12h6V6H4v6c0 4 1 5 5 6M14 12h6V6h-6v6c0 4 1 5 5 6",
	code: "m6 7-5 5 5 5M18 7l5 5-5 5M14 4l-4 16",
	link: "M9 15l6-6m-5-2 2-2a5 5 0 1 1 7 7l-2 2m-10-4-2 2a5 5 0 1 0 7 7l2-2",
	image:
		"M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm-2 15 5-5 4 4 5-7 4 5M9 8a1 1 0 1 0-2 0 1 1 0 1 0 2 0",
	imagePlus:
		"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M3 18l5-5 4 4 4-5 5 5M9 8a1 1 0 1 0-2 0 1 1 0 1 0 2 0M19 2v6m-3-3h6",
	list: "M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1",
	numbers: "M10 6h11m-11 6h11m-11 6h11M3 5l2-1v5m-2 6c0-3 5-2 3 1l-3 4h4",
	task: "m3 6 2 2 4-4m-6 12 2 2 4-4M12 6h9m-9 10h9",
	rule: "M3 12h18",
	calendar:
		"M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2m2-2v4m10-4v4M3 10h18",
	tag: "M3 4q0-1 1-1h8l9 9q1 1 0 2l-7 7q-1 1-2 0l-9-9zM8 7a1 1 0 1 0 0 2 1 1 0 1 0 0-2",
	markdown: "M1 5h22v14H1zM5 15V9l3 3 3-3v6M17 9v6m-2-2 2 2 2-2",
	expand: "M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5",
	collapse: "M8 4v5H3m18 0h-5V4M8 20v-5H3m18 0h-5v5",
};

export function icon(name) {
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.setAttribute("viewBox", "0 0 24 24");
	svg.setAttribute("aria-hidden", "true");
	const path = document.createElementNS(svg.namespaceURI, "path");
	path.setAttribute("d", paths[name]);
	if (name === "more") path.setAttribute("stroke-width", "4");
	if (name === "bold") path.setAttribute("stroke-width", "3");
	svg.append(path);
	return svg;
}

for (const holder of document.querySelectorAll("[data-icon]")) {
	holder.prepend(icon(holder.dataset.icon));
	if (holder.title) holder.setAttribute("aria-label", holder.title);
}
