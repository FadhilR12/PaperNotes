import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Folder } from '$lib/models/folder.js';
import { Note } from '$lib/models/note.js';
import { Tag } from '$lib/models/tag.js';
import { actions } from '../../src/routes/+page.server.js';

/**
 * parseQuickCommand(), findFolderByPrefix(), dan splitNameAndContent() tidak diekspor,
 * jadi diuji lewat action create dengan model yang ditiru.
 */
const folders = [new Folder('f1', 'u1', 'Kuliah', ''), new Folder('f2', 'u1', 'Kuliah S2', '')];

async function submit(desc: string, title = '') {
	const body = new FormData();
	body.set('title', title);
	body.set('desc', desc);
	const request = new Request('http://localhost/', { method: 'POST', body });
	return actions.create({ request, locals: { pb: {}, user: { id: 'u1' } } } as never);
}

/** Catatan yang disimpan: [isi, folderId, tag]. */
function savedNote() {
	const call = vi.mocked(Note.create).mock.calls[0];
	return call && [call[2].desc, call[3], call[4]];
}

beforeEach(() => {
	vi.spyOn(Folder, 'findAllByUser').mockResolvedValue(folders);
	vi.spyOn(Folder, 'create').mockResolvedValue(new Folder('baru', 'u1', 'Baru', ''));
	vi.spyOn(Tag, 'findOrCreate').mockImplementation(async (_pb, _user, name) => new Tag(name, name));
	vi.spyOn(Note, 'create').mockResolvedValue({} as Note);
});

describe('parseQuickCommand()', () => {
	it.each([
		['teks biasa', 'halo /tags ide', ['halo /tags ide', '', '']],
		['perintah tidak dikenal', '/halo dunia', ['/halo dunia', '', '']],
		['perintah dikenal bukan di awal', '/halo /tags ide', ['/halo /tags ide', '', '']],
		['folder yang tidak ada', '/Folder Kerja rapat', ['/Folder Kerja rapat', '', '']]
	])('menyimpan apa adanya: %s', async (_, desc, expected) => {
		expect(await submit(desc)).toEqual({ success: true });
		expect(savedNote()).toEqual(expected);
	});

	it.each([
		['/newFolder', '/newFolder Baru isi catatan', ['isi catatan', 'baru', '']],
		['/Folder', '/Folder Kuliah isi catatan', ['isi catatan', 'f1', '']],
		['/Folder tanpa peduli huruf besar', '/folder kuliah isi', ['isi', 'f1', '']],
		['/Folder dengan nama terpanjang', '/Folder Kuliah S2 isi', ['isi', 'f2', '']],
		['/tags', '/tags ide isi catatan', ['isi catatan', '', 'ide']],
		['beberapa /tags', '/tags ide satu /tags tugas dua', ['satu\ndua', '', 'ide, tugas']],
		['gabungan folder dan tag', '/Folder Kuliah /tags ide isi', ['isi', 'f1', 'ide']]
	])('menjalankan %s', async (_, desc, expected) => {
		expect(await submit(desc)).toEqual({ success: true, command: true });
		expect(savedNote()).toEqual(expected);
	});

	it.each(['/newFolder Kuliah', '/Folder Kuliah', '/tags ide'])(
		'tidak membuat catatan bila tanpa isi: %s',
		async (desc) => {
			expect(await submit(desc)).toEqual({ success: true, command: true });
			expect(Note.create).not.toHaveBeenCalled();
		}
	);

	it.each([
		['/newFolder', 'Gunakan format /newFolder <nama-folder> [isi catatan].'],
		['/tags', 'Gunakan format /tags <nama-tag> [isi catatan].'],
		['/newFolder A /newFolder B', 'Gunakan satu command folder untuk setiap catatan.'],
		['/Folder Kuliah /newFolder B', 'Gunakan satu command folder untuk setiap catatan.'],
		['/newFolder B /Folder Kuliah', 'Gunakan satu command folder untuk setiap catatan.']
	])('menolak "%s"', async (desc, message) => {
		expect(await submit(desc)).toEqual({ success: false, message });
		expect(Folder.create).not.toHaveBeenCalled();
		expect(Note.create).not.toHaveBeenCalled();
	});
});
