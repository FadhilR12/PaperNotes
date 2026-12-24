import { beforeEach, describe, expect, it } from 'vitest';
import { AppClient } from '../helpers/app.js';
import { expectSequence, resetTrace } from '../helpers/sequence.js';

describe('UC-05 Menulis Catatan via Perintah Slash', () => {
	let app: AppClient;

	beforeEach(async () => {
		app = await AppClient.loggedIn();
		await app.action('createFolder', { name: 'Kerja' });
		resetTrace();
	});

	it('skenario utama: /newFolder dan /tags membuat folder, tag, dan catatan', async () => {
		const desc = '/newFolder Kuliah Catatan algoritma /tags Ide';
		expect(await app.action('create', { desc })).toEqual({ success: true, command: true });
		const { note, folders, tags } = await app.load();
		const folder = folders.find((item) => item.name === 'Kuliah');
		expect(note[0]).toMatchObject({ desc: 'Catatan algoritma', folder_id: folder?.id, tags });
		expect(tags.map((tag) => tag.name)).toEqual(['ide']);
		expectSequence('uc05_perintah_slash', {
			tanpa: ['PS->FD.findAllByUser'],
			belumDigambar: ['NT->FD.findById']
		});
	});

	it('skenario utama: /Folder memakai folder yang sudah ada', async () => {
		await app.action('create', { desc: '/Folder Kerja Rapat mingguan /tags ide' });
		const { note, folders } = await app.load();
		expect(folders).toHaveLength(1);
		expect(note[0]).toMatchObject({ desc: 'Rapat mingguan', folder_id: folders[0].id });
		expectSequence('uc05_perintah_slash', {
			tanpa: ['PS->FD.create'],
			belumDigambar: ['NT->FD.findById']
		});
	});

	it.each([
		['3a. /newFolder tanpa nama', '/newFolder', 'Gunakan format /newFolder <nama-folder>'],
		['3a. /tags tanpa nama', '/tags', 'Gunakan format /tags <nama-tag>'],
		['3b. dua perintah folder', '/newFolder A /newFolder B', 'Gunakan satu command folder']
	])('%s ditolak tanpa menulis ke database', async (_, desc, message) => {
		const result = await app.action('create', { desc });
		expect(result.success).toBe(false);
		expect(result.message).toContain(message);
		const { note, folders, tags } = await app.load();
		expect([note.length, folders.length, tags.length]).toEqual([0, 1, 0]);
	});

	it('3c. perintah tanpa isi hanya membuat folder', async () => {
		const result = await app.action('create', { desc: '/newFolder Kuliah' });
		expect(result).toEqual({ success: true, command: true });
		const { note, folders } = await app.load();
		expect(note).toEqual([]);
		expect(folders.map((folder) => folder.name)).toEqual(['Kerja', 'Kuliah']);
	});
});
