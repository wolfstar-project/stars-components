import { Client, container } from '@wolfstar/http-framework';

/**
 * Makes the client and hands it to Nitro. Exporting a function, and not running this while the module loads, is what lets
 * the same entry run on every preset: a Cloudflare Worker refuses timers and I/O at that point, so there the function runs
 * with the first request. On a Node server it runs at startup.
 */
export default async function start() {
	// Nitro loads `.env` in development; in production the variables come from the deployment platform.
	const client = new Client();

	// `stars build` bundles the application, pieces and dependencies included, into `.output/server`.
	await client.load();

	const guildId = process.env.REGISTRY_GUILD_ID;
	void (guildId ? container.applicationCommandRegistry.pushAllCommandsInGuild(guildId) : container.applicationCommandRegistry.pushGlobalCommands());

	// The same call as on `node:http`. Under Nitro it binds no port: the server entry Nitro generates takes the client and
	// forwards every request to `client.fetch(request)`, and Nitro listens on this port unless `PORT` or `NITRO_PORT` is set.
	await client.listen({ port: 3000 });
}
