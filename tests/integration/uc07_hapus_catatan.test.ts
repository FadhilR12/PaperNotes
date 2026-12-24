import { beforeEach, describe, expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { expectSequence, resetTrace } from '../helpers/sequence.js';

describe('UC-07 Menghapus Catatan', () => {
	let app: AppClient;
	let id: string;

	beforeEach(async () => {
		app = await AppClient.loggedIn();
		await app.action('createFolder', { name: 'Kuliah' });
		await app.action('create', { title: 'Tetap', tags: 'ide' });
		await app.action('create', { title: 'Hapus' });
		id = (await app.load()).note[0].id;
		resetTrace();
	});

	const titles = async () => (await app.load()).note.map((note) => note.title);

	it('skenario utama: catatan terhapus permanen', async () => {
		expect(await app.action('delete', { id })).toEqual({ success: true });
		expect(await titles()).toEqual(['Tetap']);
		expectSequence('uc07_hapus_catatan');
	});

	it('2a. ID catatan kosong', async () => {
		expect(await app.action('delete', { id: '' })).toEqual({
			success: false,
			message: 'ID catatan tidak ditemukan.'
		});
	});

	it('2a. ID catatan tidak valid', async () => {
		expect((await app.action('delete', { id: 'tidakada1234567' })).success).toBe(false);
		expect(await titles()).toHaveLength(2);
	});

	it('2b. gangguan koneksi mempertahankan catatan', async () => {
		const connected = app.pb;
		app.disconnect();
		expect((await app.action('delete', { id })).success).toBe(false);
		app.pb = connected;
		expect(await titles()).toContain('Hapus');
	});

	it('menolak menghapus catatan milik pengguna lain (NFR-07)', async () => {
		const other = await AppClient.loggedIn();
		expect((await other.action('delete', { id })).success).toBe(false);
		expect(await titles()).toContain('Hapus');
	});
});
