import { createServer } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { staticHandler } from '../server/static.mjs';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const directory = process.argv[2] || 'src';
if (!['src', 'dist'].includes(directory)) {
  throw new Error('Serve directory must be src or dist.');
}
const port = Number(process.env.PORT || 5173);
const server = createServer(await staticHandler(resolve(project, directory)));
server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log('Serving ' + directory + '/ at http://127.0.0.1:' + server.address().port);
});
