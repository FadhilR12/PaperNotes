import { beforeEach, describe, expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { expectSequence, resetTrace } from '../helpers/sequence.js';

describe('UC-06 Mengubah Catatan', () => {
	let app: AppClient;
	let folderId: string;
	let id: string;

	beforeEach(async () => {
		app = await AppClient.loggedIn();
		folderId = (await app.action('createFolder', { name: 'Kuliah' })).folderId!;
		await app.action('create', { title: 'Lama', desc: 'Isi lama', tags: 'lama' });
		id = (await app.load()).note[0].id;
		resetTrace();
	});

	const history = async () => (await app.action('history', { id })).versions!;

	it('skenario utama: perubahan tersimpan dan versi lama diarsipkan', async () => {
		const input = { id, title: 'Baru', desc: 'Isi baru', folder: folderId, tags: 'baru' };
		expect(await app.action('update', input)).toEqual({ success: true });
		const { note, tags } = await app.load();
		expect(note[0]).toMatchObject({ title: 'Baru', desc: 'Isi baru', folder_id: folderId });
		expect(tags.map((tag) => tag.name)).toEqual(['baru']);
		expectSequence('uc06_ubah_catatan');
		expect(await history()).toMatchObject([{ title: 'Lama', desc: 'Isi lama' }]);
	});

	it('tidak membuat versi bila hanya tag yang ditambah', async () => {
		await app.action('update', { id, title: 'Lama', desc: 'Isi lama', tags: 'lama, baru' });
		expect((await app.load()).note[0].tags).toHaveLength(2);
		expectSequence('uc06_ubah_catatan', {
			tanpa: [
				'NT->FD.findById',
				'NT->NV.createSnapshot',
				'NT->NV.pruneOld',
				'TG->TG.deleteIfUnused'
			]
		});
		expect(await history()).toEqual([]);
	});

	it('hanya menyimpan 3 versi terakhir', async () => {
		for (const title of ['V1', 'V2', 'V3', 'V4']) {
			await app.action('update', { id, title, desc: 'Isi lama' });
		}
		expect((await history()).map((version) => version.title)).toEqual(['V3', 'V2', 'V1']);
	});

	it('3a. catatan dikosongkan ditolak', async () => {
		expect(await app.action('update', { id, title: '', desc: '' })).toEqual({
			success: false,
			message: 'Catatan tidak boleh kosong.'
		});
		expect((await app.load()).note[0].title).toBe('Lama');
	});

	it('4a. gangguan koneksi basis data', async () => {
		app.disconnect();
		const result = await app.action('update', { id, title: 'Baru', desc: 'Isi' });
		expect(result.success).toBe(false);
		expect(result.message).toBeTruthy();
	});

	it('menolak mengubah catatan milik pengguna lain (NFR-07)', async () => {
		const other = await AppClient.loggedIn();
		expect((await other.action('update', { id, title: 'Diretas' })).success).toBe(false);
		expect((await app.load()).note[0].title).toBe('Lama');
	});
});
