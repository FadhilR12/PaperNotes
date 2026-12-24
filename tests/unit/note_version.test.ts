import { describe, expect, it } from 'vitest';
import { NoteVersion } from '$lib/models/note_version.js';
import { fakePb } from '../helpers/fake_pb.js';

const record = (id: string, noteId = 'n1') => ({
	id,
	note_id: noteId,
	title: `Judul ${id}`,
	desc: 'Isi',
	created: '2026-12-01'
});

describe('NoteVersion', () => {
	it('fromRecord() dan toObject() memetakan data', () => {
		expect(NoteVersion.fromRecord(record('v1')).toObject()).toEqual({
			id: 'v1',
			title: 'Judul v1',
			desc: 'Isi',
			created_at: '2026-12-01'
		});
	});

	it('createSnapshot() menyimpan judul dan isi lama', async () => {
		const { pb, note_versions } = fakePb();
		note_versions.create.mockResolvedValue(record('v1'));
		expect((await NoteVersion.createSnapshot(pb, 'n1', 'Lama', 'Isi lama')).id).toBe('v1');
		expect(note_versions.create).toHaveBeenCalledWith({
			note_id: 'n1',
			title: 'Lama',
			desc: 'Isi lama'
		});
	});

	it.each([
		['3 versi', ['v3', 'v2', 'v1'], []],
		['5 versi', ['v5', 'v4', 'v3', 'v2', 'v1'], [['v2'], ['v1']]]
	])('pruneOld() menyisakan 3 versi terbaru dari %s', async (_, ids, deleted) => {
		const { pb, note_versions } = fakePb();
		note_versions.getFullList.mockResolvedValue(ids.map((id) => record(id)));
		await NoteVersion.pruneOld(pb, 'n1');
		expect(note_versions.delete.mock.calls).toEqual(deleted);
	});

	it('findByNote() meminta maksimal 3 versi, terbaru lebih dulu', async () => {
		const { pb, note_versions } = fakePb();
		note_versions.getList.mockResolvedValue({ items: [record('v2'), record('v1')] });
		const versions = await NoteVersion.findByNote(pb, 'n1');
		expect(versions.map((version) => version.id)).toEqual(['v2', 'v1']);
		expect(note_versions.getList).toHaveBeenCalledWith(1, 3, {
			filter: "note_id = 'n1'",
			sort: '-created,-id'
		});
	});

	it('findById() mengembalikan versi milik catatan', async () => {
		const { pb, note_versions } = fakePb();
		note_versions.getOne.mockResolvedValue(record('v1'));
		expect((await NoteVersion.findById(pb, 'n1', 'v1')).id).toBe('v1');
	});

	it('findById() menolak versi milik catatan lain', async () => {
		const { pb, note_versions } = fakePb();
		note_versions.getOne.mockResolvedValue(record('v1', 'n2'));
		await expect(NoteVersion.findById(pb, 'n1', 'v1')).rejects.toThrow(
			'Versi catatan tidak ditemukan.'
		);
	});
});
