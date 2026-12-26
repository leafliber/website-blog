import { defineConfig } from "astro/config";
import config from "../astro.config.mjs";

// Keep the code group fixture out of the public site and its content collections.
export default defineConfig({
	...config,
	outDir: "./.astro/code-groups",
	integrations: [
		...config.integrations,
		{
			name: "code-group-fixture",
			hooks: {
				"astro:config:setup"({ injectRoute }) {
					injectRoute({
						pattern: "/test/code-groups",
						entrypoint: "./tests/fixtures/CodeGroups.astro",
					});
				},
			},
		},
	],
});
