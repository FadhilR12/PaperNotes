import { beforeEach, describe, expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { expectSequence, resetTrace } from '../helpers/sequence.js';

const INVALID_NAME = 'Nama folder wajib diisi dan maksimal 100 karakter.';

describe('UC-09 Mengelompokkan Catatan (Folder & Tag)', () => {
	let app: AppClient;
	let keptId: string;

	beforeEach(async () => {
		app = await AppClient.loggedIn();
		keptId = (await app.action('createFolder', { name: 'Kerja' })).folderId!;
		await app.action('create', { title: 'Rapat', folder: keptId, tags: 'ide' });
		resetTrace();
	});

	const folderNames = async () => (await app.load()).folders.map((folder) => folder.name);

	it('membuat, mengganti nama, lalu menghapus folder', async () => {
		const { folderId: id = '' } = await app.action('createFolder', { name: 'Folder Baru' });
		expect(await app.action('renameFolder', { id, name: 'Kuliah' })).toEqual({ success: true });
		expect(await app.action('deleteFolder', { id })).toEqual({ success: true });
		expect(await folderNames()).toEqual(['Kerja']);
		expectSequence('uc09_kelompokkan_catatan');
	});

	it('memberi akhiran pada nama folder yang sama', async () => {
		await app.action('createFolder', { name: 'Kerja' });
		expect(await folderNames()).toEqual(['Kerja', 'Kerja (2)']);
	});

	it('1a. menghapus folder tidak menghapus catatan di dalamnya', async () => {
		await app.action('deleteFolder', { id: keptId });
		const { note, folders } = await app.load();
		expect(folders).toEqual([]);
		expect(note).toMatchObject([{ title: 'Rapat', folder_id: '' }]);
	});

	it.each([
		['kosong', ' '],
		['101 karakter', 'a'.repeat(101)]
	])('3a. nama folder %s ditolak', async (_, name) => {
		const rejected = { success: false, message: INVALID_NAME };
		expect(await app.action('createFolder', { name })).toEqual(rejected);
		expect(await app.action('renameFolder', { id: keptId, name })).toEqual(rejected);
		expect(await folderNames()).toEqual(['Kerja']);
	});

	it('menolak mengelola folder milik pengguna lain (NFR-07)', async () => {
		const other = await AppClient.loggedIn();
		const renamed = await other.action('renameFolder', { id: keptId, name: 'Diretas' });
		const deleted = await other.action('deleteFolder', { id: keptId });
		expect([renamed.success, deleted.success]).toEqual([false, false]);
		expect(await folderNames()).toEqual(['Kerja']);
	});
});
