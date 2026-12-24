import { beforeEach, vi } from 'vitest';

// Test tidak boleh memakai alamat PocketBase bawaan (database development).
vi.mock('$env/dynamic/private', async () => {
	const { INTEGRATION_PB_URL } = await import('./config.js');
	return { env: { POCKETBASE_URL: INTEGRATION_PB_URL } };
});

beforeEach(() => {
	// messageFor() mencatat error yang memang dipicu oleh skenario gagal.
	vi.spyOn(console, 'error').mockImplementation(() => {});
});
