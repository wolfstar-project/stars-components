import { Client, container } from '@wolfstar/http-framework';

// Nitro loads `.env` in development; in production the variables come from the deployment platform.
const client = new Client();

// `stars build` bundles the application, pieces and dependencies included, into `.output/server`.
await client.load();

const guildId = process.env.REGISTRY_GUILD_ID;
void (guildId ? container.applicationCommandRegistry.pushAllCommandsInGuild(guildId) : container.applicationCommandRegistry.pushGlobalCommands());

// The same call as on `node:http`. Under Nitro it binds no port: the server entry Nitro generates takes the client and
// forwards every request to `client.fetch(request)`, and Nitro listens on this port unless `PORT` or `NITRO_PORT` is set.
await client.listen({ port: 3000 });
