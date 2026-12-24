import type { Cookies } from '@sveltejs/kit';
import { ClientResponseError } from 'pocketbase';
import { describe, expect, it, vi } from 'vitest';
import { User } from '$lib/models/user.js';
import { fakePb } from '../helpers/fake_pb.js';

function setup(storedCookie?: string) {
	const fake = fakePb();
	const cookies = { get: vi.fn(() => storedCookie), set: vi.fn(), delete: vi.fn() };
	const user = new User(fake.pb, cookies as unknown as Cookies);
	const acceptLogin = async () => fake.authStore.save('token', { id: 'u1' });
	return { ...fake, cookies, user, acceptLogin };
}
const credentials = { email: 'uji@example.com', password: 'rahasia123' };

describe('User', () => {
	it('register() membuat akun, login, lalu menyimpan sesi', async () => {
		const { user, users, cookies, acceptLogin } = setup();
		users.authWithPassword.mockImplementation(acceptLogin);
		expect(await user.register({ name: 'Uji', ...credentials })).toEqual({ success: true });
		expect(users.create).toHaveBeenCalledWith({
			name: 'Uji',
			email: credentials.email,
			emailVisibility: true,
			password: credentials.password,
			passwordConfirm: credentials.password
		});
		expect(cookies.set).toHaveBeenCalledOnce();
	});

	it('register() melaporkan kegagalan tanpa menyimpan sesi', async () => {
		const { user, users, cookies } = setup();
		users.create.mockRejectedValue(new Error('email dipakai'));
		expect(await user.register({ name: 'Uji', ...credentials })).toMatchObject({
			success: false,
			message: 'email dipakai'
		});
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it('login() menyimpan sesi di cookie HttpOnly berumur maksimal 7 hari (NFR-06)', async () => {
		const { user, users, cookies, acceptLogin } = setup();
		users.authWithPassword.mockImplementation(acceptLogin);
		expect(await user.login(credentials)).toEqual({ success: true });
		expect(cookies.set).toHaveBeenCalledWith(
			'pb_auth',
			JSON.stringify({ token: 'token', record: { id: 'u1' } }),
			expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800 })
		);
	});

	it.each([
		[400, 'invalid_creds'],
		[0, 'internal_server_error'],
		[500, 'internal_server_error']
	])('login() memetakan status %i menjadi %s', async (status, reason) => {
		const { user, users } = setup();
		users.authWithPassword.mockRejectedValue(new ClientResponseError({ status }));
		expect(await user.login(credentials)).toMatchObject({ success: false, reason });
	});

	it('logout() mengosongkan sesi dan cookie', () => {
		const { user, authStore, cookies } = setup();
		authStore.save('token', { id: 'u1' });
		user.logout();
		expect(user.isLoggedIn).toBe(false);
		expect(user.record).toBeNull();
		expect(cookies.delete).toHaveBeenCalledWith('pb_auth', { path: '/' });
	});

	it('refresh() tidak menghubungi server saat belum login', async () => {
		const { user, users } = setup();
		expect(await user.refresh()).toBe(false);
		expect(users.authRefresh).not.toHaveBeenCalled();
	});

	it('refresh() memperbarui cookie saat token masih berlaku', async () => {
		const { user, authStore, cookies } = setup();
		authStore.save('token', { id: 'u1' });
		expect(await user.refresh()).toBe(true);
		expect(cookies.set).toHaveBeenCalledOnce();
	});

	it('refresh() mengeluarkan pengguna saat token ditolak', async () => {
		const { user, users, authStore } = setup();
		authStore.save('token', { id: 'u1' });
		users.authRefresh.mockRejectedValue(new Error('ditolak'));
		expect(await user.refresh()).toBe(false);
		expect(user.isLoggedIn).toBe(false);
	});

	it('loadSession() memulihkan sesi dari cookie', () => {
		const { user } = setup(JSON.stringify({ token: 'token', record: { id: 'u1' } }));
		user.loadSession();
		expect(user.record).toEqual({ id: 'u1' });
	});

	it('loadSession() mengabaikan cookie yang tidak ada', () => {
		const { user, authStore } = setup();
		user.loadSession();
		expect(authStore.save).not.toHaveBeenCalled();
	});

	it('loadSession() menghapus cookie yang rusak', () => {
		const { user, cookies } = setup('bukan json');
		user.loadSession();
		expect(cookies.delete).toHaveBeenCalledOnce();
		expect(user.isLoggedIn).toBe(false);
	});
});
