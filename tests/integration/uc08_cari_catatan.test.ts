import { describe, expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { expectSequence, resetTrace } from '../helpers/sequence.js';

/** Pencocokan kata kunci ada di search_dialog.svelte (sisi klien), jadi di sini diuji datanya. */
describe('UC-08 Menemukan Catatan (Pencarian)', () => {
	it('memuat judul, isi, dan tag semua catatan sebagai bahan pencarian', async () => {
		const app = await AppClient.loggedIn();
		await app.action('createFolder', { name: 'Kuliah' });
		await app.action('create', { title: 'Algoritma', desc: 'Sorting', tags: 'kuliah' });
		await app.action('create', { title: 'Belanja', desc: 'Susu' });
		resetTrace();
		const { note } = await app.load();
		expect(note).toMatchObject([
			{ title: 'Belanja', desc: 'Susu', tags: [] },
			{ title: 'Algoritma', desc: 'Sorting', tags: [{ name: 'kuliah' }] }
		]);
		expectSequence('uc08_cari_catatan');
	});

	it('tidak memuat catatan, folder, atau tag milik pengguna lain (NFR-07)', async () => {
		const owner = await AppClient.loggedIn();
		await owner.action('create', { desc: '/newFolder Rahasia isi /tags rahasia' });
		const other = await AppClient.loggedIn();
		expect(await other.load()).toEqual({ note: [], folders: [], tags: [] });
	});
});
