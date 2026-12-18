import { envParseInteger, envParseString } from '@wolfstar/env-utilities';
import { Client, container } from '@wolfstar/http-framework';
import { PingCommand } from './commands/ping.js';
import { registerCommands } from './lib/register-commands.js';

const client = new Client();

// Pieces are loaded explicitly instead of scanned from `dist/commands`, so the same source also runs when a project bundles
// it into one file (its own `build.rollupOptions.input`, or Nitro).
await container.stores.loadPiece({ name: 'ping', piece: PingCommand, store: 'commands' });
await client.load({ baseUserDirectory: null });
void registerCommands();

const address = envParseString('HTTP_ADDRESS', '0.0.0.0');
const port = envParseInteger('HTTP_PORT', 3000);
await client.listen({ address, port });

container.logger.info(`Listening on ${address}:${port}`);
