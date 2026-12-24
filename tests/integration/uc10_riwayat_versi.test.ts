import { beforeEach, describe, expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { expectSequence, resetTrace } from '../helpers/sequence.js';

describe('UC-10 Meninjau dan Memulihkan Versi Catatan', () => {
	let app: AppClient;
	let folderId: string;
	let id: string;

	beforeEach(async () => {
		app = await AppClient.loggedIn();
		folderId = (await app.action('createFolder', { name: 'Kuliah' })).folderId!;
		await app.action('create', { title: 'Lama', desc: 'Isi lama', tags: 'ide' });
		id = (await app.load()).note[0].id;
	});

	const edit = () => app.action('update', { id, title: 'Baru', desc: 'Isi baru', tags: 'ide' });

	it('skenario utama: versi lama ditinjau lalu dipulihkan', async () => {
		await edit();
		resetTrace();
		const { versions = [] } = await app.action('history', { id });
		expect(versions).toMatchObject([{ title: 'Lama', desc: 'Isi lama' }]);
		const restored = await app.action('restoreVersion', {
			id,
			versionId: versions[0].id,
			tags: 'ide'
		});
		expect(restored).toEqual({ success: true });
		expect((await app.load()).note[0]).toMatchObject({ title: 'Lama', desc: 'Isi lama' });
		expectSequence('uc10_riwayat_versi');

		const after = await app.action('history', { id });
		expect(after.versions?.map((version) => version.title)).toEqual(['Baru', 'Lama']);
	});

	it('memulihkan versi catatan yang berada di folder', async () => {
		await edit();
		resetTrace();
		const { versions = [] } = await app.action('history', { id });
		const input = { id, versionId: versions[0].id, folder: folderId, tags: 'ide' };
		await app.action('restoreVersion', input);
		expect((await app.load()).note[0]).toMatchObject({ title: 'Lama', folder_id: folderId });
		expectSequence('uc10_riwayat_versi', { belumDigambar: ['NT->FD.findById'] });
	});

	it('2a. belum ada riwayat revisi', async () => {
		expect(await app.action('history', { id })).toEqual({ success: true, versions: [] });
	});

	it('2b. gagal memuat riwayat saat koneksi terputus', async () => {
		app.disconnect();
		const result = await app.action('history', { id });
		expect(result.success).toBe(false);
		expect(result.message).toBeTruthy();
	});

	it('menolak versi milik catatan lain', async () => {
		await edit();
		const { versions = [] } = await app.action('history', { id });
		await app.action('create', { title: 'Catatan lain' });
		const otherId = (await app.load()).note[0].id;
		const input = { id: otherId, versionId: versions[0].id };
		expect(await app.action('restoreVersion', input)).toEqual({
			success: false,
			message: 'Versi catatan tidak ditemukan.'
		});
	});
});
