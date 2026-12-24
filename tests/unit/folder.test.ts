import { describe, expect, it } from 'vitest';
import { Folder } from '$lib/models/folder.js';
import { fakePb } from '../helpers/fake_pb.js';

const record = (id: string, name: string, user = 'u1') => ({
	id,
	name,
	user,
	created: '2026-12-01'
});

describe('Folder', () => {
	it('fromRecord() dan toObject() memetakan data tanpa membocorkan pemilik', () => {
		const folder = Folder.fromRecord(record('f1', 'Kuliah'));
		expect(folder.user).toBe('u1');
		expect(folder.toObject()).toEqual({ id: 'f1', name: 'Kuliah', created_at: '2026-12-01' });
	});

	it.each([
		['kosong', '', false],
		['1 karakter', 'a', true],
		['100 karakter', 'a'.repeat(100), true],
		['101 karakter', 'a'.repeat(101), false]
	])('isValidName() untuk nama %s', (_, name, expected) => {
		expect(Folder.isValidName(name)).toBe(expected);
	});

	it('findAllByUser() hanya meminta folder milik pengguna, urut nama', async () => {
		const { pb, folders } = fakePb();
		folders.getFullList.mockResolvedValue([record('f1', 'A'), record('f2', 'B')]);
		const result = await Folder.findAllByUser(pb, 'u1');
		expect(result.map((folder) => folder.name)).toEqual(['A', 'B']);
		expect(folders.getFullList).toHaveBeenCalledWith({ filter: "user = 'u1'", sort: 'name' });
	});

	it('findById() mengembalikan folder milik pengguna', async () => {
		const { pb, folders } = fakePb();
		folders.getOne.mockResolvedValue(record('f1', 'Kuliah'));
		expect((await Folder.findById(pb, 'u1', 'f1')).id).toBe('f1');
	});

	it('findById() menolak folder milik pengguna lain', async () => {
		const { pb, folders } = fakePb();
		folders.getOne.mockResolvedValue(record('f1', 'Kuliah', 'u2'));
		await expect(Folder.findById(pb, 'u1', 'f1')).rejects.toThrow('Folder tidak ditemukan.');
	});

	it.each([
		['nama belum dipakai', [], 'Kuliah'],
		['nama sudah dipakai', ['Kuliah'], 'Kuliah (2)'],
		['nama dan akhirannya sudah dipakai', ['Kuliah', 'Kuliah (2)'], 'Kuliah (3)']
	])('create() saat %s', async (_, existing, expected) => {
		const { pb, folders } = fakePb();
		folders.getFullList.mockResolvedValue(existing.map((name) => record(name, name)));
		folders.create.mockResolvedValue(record('baru', expected));
		await Folder.create(pb, 'u1', 'Kuliah');
		expect(folders.create).toHaveBeenCalledWith({ name: expected, user: 'u1' });
	});

	it('rename() menyimpan nama baru', async () => {
		const { pb, folders } = fakePb();
		const folder = Folder.fromRecord(record('f1', 'Lama'));
		await folder.rename(pb, 'Baru');
		expect(folders.update).toHaveBeenCalledWith('f1', { name: 'Baru' });
		expect(folder.name).toBe('Baru');
	});

	it('rename() tidak mengubah nama saat penyimpanan gagal', async () => {
		const { pb, folders } = fakePb();
		folders.update.mockRejectedValue(new Error('gagal'));
		const folder = Folder.fromRecord(record('f1', 'Lama'));
		await expect(folder.rename(pb, 'Baru')).rejects.toThrow('gagal');
		expect(folder.name).toBe('Lama');
	});

	it('delete() melepas semua catatan dari folder sebelum menghapusnya', async () => {
		const { pb, folders, notes } = fakePb();
		notes.getFullList.mockResolvedValue([{ id: 'n1' }, { id: 'n2' }]);
		await Folder.fromRecord(record('f1', 'Kuliah')).delete(pb);
		expect(notes.update.mock.calls).toEqual([
			['n1', { folder: '' }],
			['n2', { folder: '' }]
		]);
		expect(notes.delete).not.toHaveBeenCalled();
		expect(folders.delete).toHaveBeenCalledWith('f1');
		expect(folders.delete.mock.invocationCallOrder[0]).toBeGreaterThan(
			notes.update.mock.invocationCallOrder[1]
		);
	});
});
