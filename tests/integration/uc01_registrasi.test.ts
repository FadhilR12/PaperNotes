import { describe, expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { PASSWORD, uniqueEmail } from '../helpers/config.js';
import { expectSequence, resetTrace } from '../helpers/sequence.js';

const form = () => ({ name: 'Uji', email: uniqueEmail(), password: PASSWORD, terms: 'on' });

describe('UC-01 Registrasi Akun Pengguna', () => {
	it('skenario utama: akun tersimpan, sesi dibuat, lalu ke dashboard', async () => {
		resetTrace();
		const app = new AppClient();
		const input = form();
		expect(await app.signup(input)).toEqual({ type: 'redirect', status: 303, location: '/' });
		expect(app.pb.authStore.record).toMatchObject({ name: input.name, email: input.email });
		expect(app.jar.has('pb_auth')).toBe(true);
		expectSequence('uc01_registrasi');
	});

	it.each([
		['kolom kosong', { name: '' }, 'name', 'Lengkapi semua kolom sebelum mengirim.'],
		['email salah', { email: 'salah' }, 'email', 'Format email tidak valid.'],
		['kata sandi pendek', { password: '1234567' }, 'password', 'Kata sandi minimal 8 karakter.'],
		['tanpa persetujuan', { terms: '' }, 'terms', 'Kamu harus menyetujui syarat dan ketentuan.']
	])('3a. validasi form gagal: %s', async (_, change, field, message) => {
		const app = new AppClient();
		const result = await app.signup({ ...form(), ...change });
		expect(result).toMatchObject({ type: 'failure', status: 400 });
		expect(result.type === 'failure' && result.data.errors?.[field]).toContain(message);
		expect(app.jar.size).toBe(0);
	});

	it('6a. email sudah terdaftar', async () => {
		const input = form();
		await new AppClient().signup(input);
		resetTrace();
		const app = new AppClient();
		expect(await app.signup(input)).toMatchObject({
			type: 'failure',
			data: { message: 'Gagal membuat akun. Email mungkin sudah digunakan.' }
		});
		expect(app.jar.size).toBe(0);
		expectSequence('uc01_registrasi', { tanpa: ['US->US.saveSession'] });
	});
});
