import { beforeEach, describe, expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { expectSequence, resetTrace } from '../helpers/sequence.js';

describe('UC-04 Membuat Catatan Cepat (Quick Capture)', () => {
	let app: AppClient;
	let folderId: string;

	beforeEach(async () => {
		app = await AppClient.loggedIn();
		folderId = (await app.action('createFolder', { name: 'Kuliah' })).folderId!;
		await app.action('create', { title: 'Catatan lama', desc: 'Isi' });
		resetTrace();
	});

	it('skenario utama: catatan dengan folder dan tag tampil paling atas', async () => {
		const result = await app.action('create', {
			title: 'Catatan baru',
			desc: 'Isi baru',
			folder: folderId,
			tags: 'Ide, tugas'
		});
		expect(result).toEqual({ success: true });
		const { note } = await app.load();
		expect(note.map((item) => item.title)).toEqual(['Catatan baru', 'Catatan lama']);
		expect(note[0]).toMatchObject({ desc: 'Isi baru', folder_id: folderId });
		expect(note[0].tags.map((tag) => tag.name).sort()).toEqual(['ide', 'tugas']);
		expectSequence('uc04_catatan_cepat');
	});

	it('skenario utama tanpa memilih folder', async () => {
		await app.action('create', { title: 'Catatan baru', desc: 'Isi', tags: 'ide' });
		expect((await app.load()).note[0].folder_id).toBe('');
		expectSequence('uc04_catatan_cepat', { tanpa: ['NT->FD.findById'] });
	});

	it.each([
		['judul', { title: '', desc: 'Isi' }, { title: 'Catatan tanpa judul', desc: 'Isi' }],
		[
			'isi',
			{ title: 'Judul', desc: '' },
			{ title: 'Judul', desc: 'Sebuah pemikiran yang baru saja ditulis.' }
		]
	])('mengisi %s bawaan bila dikosongkan', async (_, input, expected) => {
		await app.action('create', input);
		expect((await app.load()).note[0]).toMatchObject(expected);
	});

	it('5a. form kosong ditolak', async () => {
		expect(await app.action('create', { title: ' ', desc: '' })).toEqual({
			success: false,
			message: 'Catatan tidak boleh kosong.'
		});
		expect((await app.load()).note).toHaveLength(1);
	});
});
