import { describe, expect, it } from 'vitest';
import { Note } from '$lib/models/note.js';
import { Tag } from '$lib/models/tag.js';
import { fakePb } from '../helpers/fake_pb.js';

const record = (overrides = {}) => ({
	id: 'n1',
	user: 'u1',
	folder: '',
	title: 'Judul',
	desc: 'Isi',
	created: '2026-12-01',
	...overrides
});
const folderRecord = { id: 'f1', user: 'u1', name: 'Kuliah', created: '2026-12-01' };

describe('Note', () => {
	it('toObject() menyertakan folder dan tag', () => {
		const note = new Note(record({ folder: 'f1' }), [new Tag('t1', 'ide')]);
		expect(note.toObject()).toEqual({
			id: 'n1',
			title: 'Judul',
			desc: 'Isi',
			created_at: '2026-12-01',
			folder_id: 'f1',
			tags: [{ id: 't1', name: 'ide' }]
		});
	});

	it('findAllByUser() mengurutkan dari yang terbaru dan memasang tag', async () => {
		const { pb, notes, note_tags } = fakePb();
		notes.getFullList.mockResolvedValue([record(), record({ id: 'n2' })]);
		note_tags.getFullList.mockResolvedValue([{ id: 'r1', note_id: 'n1', tag_id: 't1' }]);
		const result = await Note.findAllByUser(pb, 'u1', [new Tag('t1', 'ide')]);
		expect(result.map((note) => note.tags.length)).toEqual([1, 0]);
		expect(notes.getFullList).toHaveBeenCalledWith({ filter: "user = 'u1'", sort: '-created' });
	});

	it('findAllByUser() tidak mengambil relasi tag saat belum ada catatan', async () => {
		const { pb, note_tags } = fakePb();
		expect(await Note.findAllByUser(pb, 'u1', [])).toEqual([]);
		expect(note_tags.getFullList).not.toHaveBeenCalled();
	});

	it('findById() mengembalikan catatan milik pengguna', async () => {
		const { pb, notes } = fakePb();
		notes.getOne.mockResolvedValue(record());
		expect((await Note.findById(pb, 'u1', 'n1')).title).toBe('Judul');
	});

	it('findById() menolak catatan milik pengguna lain', async () => {
		const { pb, notes } = fakePb();
		notes.getOne.mockResolvedValue(record({ user: 'u2' }));
		await expect(Note.findById(pb, 'u1', 'n1')).rejects.toThrow('Catatan tidak ditemukan.');
	});

	it('create() menyimpan catatan beserta folder dan tag', async () => {
		const { pb, notes, folders, tags, note_tags } = fakePb();
		folders.getOne.mockResolvedValue(folderRecord);
		notes.create.mockResolvedValue(record({ folder: 'f1' }));
		tags.create.mockResolvedValue({ id: 't1', name: 'ide' });
		const note = await Note.create(pb, 'u1', { title: 'Judul', desc: 'Isi' }, 'f1', 'ide');
		expect(note.folder_id).toBe('f1');
		expect(notes.create).toHaveBeenCalledWith({
			title: 'Judul',
			desc: 'Isi',
			user: 'u1',
			folder: 'f1'
		});
		expect(note_tags.create).toHaveBeenCalledWith({ note_id: 'n1', tag_id: 't1' });
	});

	it.each([
		['tag tidak valid', '', 'a'.repeat(51), 'Gunakan maksimal 10 tag'],
		['folder milik orang lain', 'f1', '', 'Folder tidak ditemukan.']
	])('create() tidak menyimpan apa pun saat %s', async (_, folderId, tagInput, message) => {
		const { pb, notes, folders } = fakePb();
		folders.getOne.mockResolvedValue({ ...folderRecord, user: 'u2' });
		await expect(
			Note.create(pb, 'u1', { title: 'Judul', desc: 'Isi' }, folderId, tagInput)
		).rejects.toThrow(message);
		expect(notes.create).not.toHaveBeenCalled();
	});

	it.each([
		['judul berubah', { title: 'Baru', desc: 'Isi' }, 1],
		['isi berubah', { title: 'Judul', desc: 'Baru' }, 1],
		['judul dan isi tetap', { title: 'Judul', desc: 'Isi' }, 0]
	])('update() mengarsipkan versi lama hanya bila perlu: %s', async (_, data, snapshots) => {
		const { pb, notes, note_versions } = fakePb();
		const note = new Note(record());
		await note.update(pb, 'u1', data, '', '');
		expect(notes.update).toHaveBeenCalledWith('n1', { ...data, folder: '' });
		expect(note_versions.create).toHaveBeenCalledTimes(snapshots);
		if (snapshots) {
			expect(note_versions.create).toHaveBeenCalledWith({
				note_id: 'n1',
				title: 'Judul',
				desc: 'Isi'
			});
		}
		expect(note.toObject()).toMatchObject(data);
	});

	it('update() tidak membuat versi saat penyimpanan gagal', async () => {
		const { pb, notes, note_versions } = fakePb();
		notes.update.mockRejectedValue(new Error('gagal'));
		const note = new Note(record());
		await expect(note.update(pb, 'u1', { title: 'Baru', desc: '' }, '', '')).rejects.toThrow();
		expect(note_versions.create).not.toHaveBeenCalled();
		expect(note.title).toBe('Judul');
	});

	it('delete() menghapus catatan', async () => {
		const { pb, notes } = fakePb();
		await new Note(record()).delete(pb);
		expect(notes.delete).toHaveBeenCalledWith('n1');
	});

	it('getHistory() mengambil versi milik catatan', async () => {
		const { pb, note_versions } = fakePb();
		note_versions.getList.mockResolvedValue({ items: [{ id: 'v1', note_id: 'n1' }] });
		expect((await new Note(record()).getHistory(pb)).map((version) => version.id)).toEqual(['v1']);
	});

	it('restoreVersion() memakai judul dan isi dari versi terpilih', async () => {
		const { pb, notes, note_versions } = fakePb();
		note_versions.getOne.mockResolvedValue({
			id: 'v1',
			note_id: 'n1',
			title: 'Lama',
			desc: 'Dulu'
		});
		await new Note(record()).restoreVersion(pb, 'u1', 'v1', '', '');
		expect(notes.update).toHaveBeenCalledWith('n1', { title: 'Lama', desc: 'Dulu', folder: '' });
	});

	it('restoreVersion() menolak versi milik catatan lain', async () => {
		const { pb, notes, note_versions } = fakePb();
		note_versions.getOne.mockResolvedValue({ id: 'v1', note_id: 'n2' });
		await expect(new Note(record()).restoreVersion(pb, 'u1', 'v1', '', '')).rejects.toThrow(
			'Versi catatan tidak ditemukan.'
		);
		expect(notes.update).not.toHaveBeenCalled();
	});
});
