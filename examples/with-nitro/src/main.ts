import { Client, container } from '@wolfstar/http-framework';
import { PingCommand } from './commands/ping.js';

// Nitro loads `.env` in development; in production the variables come from the deployment platform.
const client = new Client();

// Nitro bundles the application, dependencies included, into `.output/server`: pieces are loaded explicitly.
await container.stores.loadPiece({ name: 'ping', piece: PingCommand, store: 'commands' });
await client.load({ baseUserDirectory: null });

const guildId = process.env.REGISTRY_GUILD_ID;
void (guildId ? container.applicationCommandRegistry.pushAllCommandsInGuild(guildId) : container.applicationCommandRegistry.pushGlobalCommands());

// The same call as on `node:http`. Under Nitro it binds no port: the server entry Nitro generates takes the client and
// forwards every request to `client.fetch(request)`, and Nitro listens on this port unless `PORT` or `NITRO_PORT` is set.
await client.listen({ port: 3000 });
