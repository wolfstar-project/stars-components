import { defineConfig } from '@wolfstar/http-framework/config';

export default defineConfig({
	// `stars build` makes a Node server, or a build for the host it detects. For another one, set `preset`
	// ('cloudflare-module', 'vercel', 'netlify', 'aws-lambda', 'bun', 'deno-deploy', …), `NITRO_PRESET` or `--preset`.
	nitro: {}
});
