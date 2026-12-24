// Menjalankan PocketBase khusus testing dengan database sementara.
// pb/pb_data (data development) tidak pernah dipakai.
// Pemakaian: node tests/helpers/serve_pocketbase.mjs <port>
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const port = process.argv[2] ?? '8091';
const pbRoot = resolve(import.meta.dirname, '../../pb');
const binary =
	process.env.POCKETBASE_BIN ??
	join(pbRoot, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase');
const dataDir = mkdtempSync(join(tmpdir(), 'papernotes-test-'));

const server = spawn(
	binary,
	[
		'serve',
		`--http=127.0.0.1:${port}`,
		`--dir=${dataDir}`,
		`--hooksDir=${join(pbRoot, 'pb_hooks')}`,
		`--migrationsDir=${join(pbRoot, 'pb_migrations')}`,
		'--automigrate=false'
	],
	{ stdio: ['ignore', 'ignore', 'inherit'] }
);

server.on('error', (error) => {
	console.error(`PocketBase gagal dijalankan (${binary}): ${error.message}`);
	process.exit(1);
});
server.on('exit', (code) => {
	rmSync(dataDir, { recursive: true, force: true });
	process.exit(code ?? 0);
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill());
