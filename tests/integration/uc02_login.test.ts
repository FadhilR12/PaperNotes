import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { PASSWORD, uniqueEmail } from '../helpers/config.js';
import { expectSequence, resetTrace } from '../helpers/sequence.js';

describe('UC-02 Masuk Akun Pengguna (Login)', () => {
	const email = uniqueEmail();

	beforeAll(async () => {
		await new AppClient().signup({ name: 'Uji', email, password: PASSWORD, terms: 'on' });
	});
	beforeEach(resetTrace);

	it('skenario utama: sesi tersimpan lalu ke dashboard', async () => {
		const app = new AppClient();
		const result = await app.login({ email, password: PASSWORD });
		expect(result).toEqual({ type: 'redirect', status: 303, location: '/' });
		expect(app.jar.get('pb_auth')?.options).toMatchObject({ httpOnly: true, maxAge: 604800 });
		expectSequence('uc02_login');
	});

	it.each([
		['email kosong', { email: '' }, 'Lengkapi semua kolom sebelum mengirim.'],
		['email tidak valid', { email: 'salah' }, 'Format email tidak valid.'],
		['kata sandi kosong', { password: '' }, 'Lengkapi semua kolom sebelum mengirim.']
	])('3a. validasi form gagal: %s', async (_, change, message) => {
		const result = await new AppClient().login({ email, password: PASSWORD, ...change });
		expect(result).toMatchObject({ type: 'failure', status: 400, data: { message } });
	});

	it('6a. kredensial salah', async () => {
		const app = new AppClient();
		expect(await app.login({ email, password: 'salah12345' })).toMatchObject({
			type: 'failure',
			status: 401,
			data: { message: 'Email atau kata sandi salah.' }
		});
		expect(app.jar.size).toBe(0);
		expectSequence('uc02_login', { tanpa: ['US->US.saveSession'] });
	});

	it('6b. gangguan koneksi basis data', async () => {
		const app = new AppClient();
		app.disconnect();
		const result = await app.login({ email, password: PASSWORD });
		expect(result).toMatchObject({ type: 'failure', status: 500 });
		expect(result.type === 'failure' && result.data.message).toBeTruthy();
	});
});
