import { isRedirect } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { handle } from '../../src/hooks.server.js';
import { actions } from '../../src/routes/+page.server.js';
import { AppClient } from '../helpers/app.js';

/** Mengembalikan tujuan redirect, atau 'halaman' bila permintaan diteruskan. */
async function visit(path: string, app: AppClient) {
	const event = { cookies: app.cookies, locals: {}, url: new URL(path, 'http://localhost') };
	try {
		await handle({ event, resolve: async () => new Response('ok') } as never);
		return 'halaman';
	} catch (error) {
		if (isRedirect(error)) return error.location;
		throw error;
	}
}

describe('FR-09 Proteksi Halaman', () => {
	it.each([
		['/', '/login'],
		['/login', 'halaman'],
		['/signup', 'halaman'],
		['/terms', 'halaman'],
		['/privacy', 'halaman']
	])('pengunjung membuka %s: %s', async (path, expected) => {
		expect(await visit(path, new AppClient())).toBe(expected);
	});

	it.each([
		['/', 'halaman'],
		['/login', '/'],
		['/signup', '/']
	])('pengguna yang sudah login membuka %s: %s', async (path, expected) => {
		expect(await visit(path, await AppClient.loggedIn())).toBe(expected);
	});

	it('token palsu diarahkan ke login dan cookienya dihapus', async () => {
		const app = new AppClient();
		const payload = btoa(JSON.stringify({ exp: 9999999999 }));
		app.cookies.set(
			'pb_auth',
			JSON.stringify({ token: `a.${payload}.b`, record: { id: 'palsu' } }),
			{ path: '/' }
		);
		expect(await visit('/', app)).toBe('/login');
		expect(app.jar.has('pb_auth')).toBe(false);
	});

	it.each(Object.keys(actions) as (keyof typeof actions & string)[])(
		'action %s menolak pengguna yang belum login',
		async (name) => {
			expect(await new AppClient().action(name as 'create', { id: 'x' })).toEqual({
				success: false,
				message: 'Harap login terlebih dahulu.'
			});
		}
	);
});
