import { describe, expect, it } from 'vitest';
import { userLoginSchema, userSchema } from '$lib/validation/user.js';

const valid = { name: 'Uji', email: 'uji@example.com', password: 'rahasia1', terms: 'on' };
const EMPTY = 'Lengkapi semua kolom sebelum mengirim.';

function firstError(result: { error?: { issues: { message: string }[] } }) {
	return result.error?.issues[0]?.message;
}

describe('userSchema', () => {
	it('menerima data lengkap dan membuang spasi tepi', () => {
		expect(userSchema.parse({ ...valid, name: '  Uji ' }).name).toBe('Uji');
	});

	it.each([
		['nama kosong', { name: '  ' }, EMPTY],
		['email kosong', { email: '' }, EMPTY],
		['format email salah', { email: 'bukan-email' }, 'Format email tidak valid.'],
		['kata sandi kosong', { password: '' }, EMPTY],
		['kata sandi 7 karakter', { password: '1234567' }, 'Kata sandi minimal 8 karakter.'],
		['syarat belum disetujui', { terms: undefined }, 'Kamu harus menyetujui syarat dan ketentuan.']
	])('menolak %s', (_, change, message) => {
		expect(firstError(userSchema.safeParse({ ...valid, ...change }))).toBe(message);
	});
});

describe('userLoginSchema', () => {
	it('menerima email dan kata sandi', () => {
		expect(userLoginSchema.safeParse({ email: valid.email, password: 'x' }).success).toBe(true);
	});

	it.each([
		['email kosong', { email: '' }, EMPTY],
		['format email salah', { email: 'bukan-email' }, 'Format email tidak valid.'],
		['kata sandi kosong', { password: '' }, EMPTY]
	])('menolak %s', (_, change, message) => {
		const input = { email: valid.email, password: 'x', ...change };
		expect(firstError(userLoginSchema.safeParse(input))).toBe(message);
	});
});
