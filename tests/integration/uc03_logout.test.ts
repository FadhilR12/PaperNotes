import { expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { expectSequence } from '../helpers/sequence.js';

it('UC-03 Logout, skenario utama: sesi dihapus lalu ke halaman login', async () => {
	const app = await AppClient.loggedIn();
	expect(app.jar.has('pb_auth')).toBe(true);
	expect(await app.logout()).toEqual({ type: 'redirect', status: 303, location: '/login' });
	expect(app.jar.has('pb_auth')).toBe(false);
	expect(app.pb.authStore.isValid).toBe(false);
	expectSequence('uc03_logout');
});
