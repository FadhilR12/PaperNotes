import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { INTEGRATION_PB_PORT, INTEGRATION_PB_URL } from './config.js';

async function isHealthy(): Promise<boolean> {
	try {
		return (await fetch(`${INTEGRATION_PB_URL}/api/health`)).ok;
	} catch {
		return false;
	}
}

export default async function setup() {
	if (await isHealthy()) {
		throw new Error(`Port ${INTEGRATION_PB_PORT} sudah dipakai. Hentikan proses itu lebih dulu.`);
	}

	const server = spawn(
		process.execPath,
		['tests/helpers/serve_pocketbase.mjs', String(INTEGRATION_PB_PORT)],
		{ stdio: 'inherit' }
	);

	const deadline = Date.now() + 20_000;
	while (!(await isHealthy())) {
		if (server.exitCode !== null || Date.now() > deadline) {
			server.kill();
			throw new Error('PocketBase untuk testing gagal dijalankan.');
		}
		await new Promise((resolve) => setTimeout(resolve, 100));
	}

	return async () => {
		const exited = once(server, 'exit');
		server.kill();
		await exited;
	};
}
