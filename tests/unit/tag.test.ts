import { describe, expect, it } from 'vitest';
import { Tag } from '$lib/models/tag.js';
import { fakePb } from '../helpers/fake_pb.js';

const names = (count: number) => Array.from({ length: count }, (_, index) => `tag${index}`);

describe('Tag', () => {
	it('fromRecord() dan toObject() memetakan data', () => {
		expect(Tag.fromRecord({ id: 't1', name: 'ide' }).toObject()).toEqual({ id: 't1', name: 'ide' });
	});

	it('normalizeName() membuang spasi tepi dan mengecilkan huruf', () => {
		expect(Tag.normalizeName('  Ide BARU ')).toBe('ide baru');
	});

	it.each([
		['kosong', '', []],
		['hanya koma dan spasi', ' , ,', []],
		['campuran huruf dan duplikat', 'Ide, ide ,KULIAH', ['ide', 'kuliah']],
		['tepat 10 tag', names(10).join(','), names(10)],
		['tepat 50 karakter', 'a'.repeat(50), ['a'.repeat(50)]]
	])('parseNames() menerima input %s', (_, input, expected) => {
		expect(Tag.parseNames(input)).toEqual(expected);
	});

	it.each([
		['11 tag', names(11).join(',')],
		['tag 51 karakter', 'a'.repeat(51)]
	])('parseNames() menolak %s', (_, input) => {
		expect(() => Tag.parseNames(input)).toThrow('Gunakan maksimal 10 tag');
	});

	it('findAllByUser() hanya meminta tag milik pengguna, urut nama', async () => {
		const { pb, tags } = fakePb();
		tags.getFullList.mockResolvedValue([{ id: 't1', name: 'ide' }]);
		expect(await Tag.findAllByUser(pb, 'u1')).toEqual([new Tag('t1', 'ide')]);
		expect(tags.getFullList).toHaveBeenCalledWith({ filter: "user = 'u1'", sort: 'name' });
	});

	it('findByUserGroupedByNote() mengelompokkan tag dan melewati tag yang tidak dikenal', async () => {
		const { pb, note_tags } = fakePb();
		note_tags.getFullList.mockResolvedValue([
			{ id: 'r1', note_id: 'n1', tag_id: 't1' },
			{ id: 'r2', note_id: 'n1', tag_id: 't2' },
			{ id: 'r3', note_id: 'n2', tag_id: 'asing' }
		]);
		const [ide, kuliah] = [new Tag('t1', 'ide'), new Tag('t2', 'kuliah')];
		const grouped = await Tag.findByUserGroupedByNote(pb, 'u1', [ide, kuliah]);
		expect([...grouped]).toEqual([['n1', [ide, kuliah]]]);
	});

	it('findOrCreate() memakai tag yang sudah ada', async () => {
		const { pb, tags } = fakePb();
		tags.getFullList.mockResolvedValue([{ id: 't1', name: 'ide' }]);
		expect((await Tag.findOrCreate(pb, 'u1', ' IDE ')).id).toBe('t1');
		expect(tags.create).not.toHaveBeenCalled();
	});

	it('findOrCreate() membuat tag yang belum ada', async () => {
		const { pb, tags } = fakePb();
		tags.create.mockResolvedValue({ id: 't2', name: 'baru' });
		expect((await Tag.findOrCreate(pb, 'u1', 'Baru')).id).toBe('t2');
		expect(tags.create).toHaveBeenCalledWith({ name: 'baru', user: 'u1' });
	});

	it.each([
		['kosong', '  '],
		['51 karakter', 'a'.repeat(51)]
	])('findOrCreate() menolak nama %s', async (_, name) => {
		await expect(Tag.findOrCreate(fakePb().pb, 'u1', name)).rejects.toThrow('Nama tag wajib diisi');
	});

	it('syncForNote() menambah tag baru, mempertahankan yang tetap, dan melepas sisanya', async () => {
		const { pb, tags, note_tags } = fakePb();
		tags.getFullList.mockResolvedValue([
			{ id: 't1', name: 'tetap' },
			{ id: 't2', name: 'lepas' }
		]);
		note_tags.getFullList.mockResolvedValue([
			{ id: 'r1', note_id: 'n1', tag_id: 't1' },
			{ id: 'r2', note_id: 'n1', tag_id: 't2' }
		]);
		tags.create.mockResolvedValue({ id: 't3', name: 'baru' });

		await Tag.syncForNote(pb, 'u1', 'n1', ['tetap', 'baru']);

		expect(tags.create.mock.calls).toEqual([[{ name: 'baru', user: 'u1' }]]);
		expect(note_tags.create.mock.calls).toEqual([[{ note_id: 'n1', tag_id: 't3' }]]);
		expect(note_tags.delete.mock.calls).toEqual([['r2']]);
		expect(tags.delete.mock.calls).toEqual([['t2']]);
	});

	it.each([
		['masih dipakai', 1, 0],
		['tidak dipakai lagi', 0, 1]
	])('deleteIfUnused() saat tag %s', async (_, totalItems, deletions) => {
		const { pb, tags, note_tags } = fakePb();
		note_tags.getList.mockResolvedValue({ items: [], totalItems });
		await new Tag('t1', 'ide').deleteIfUnused(pb);
		expect(tags.delete).toHaveBeenCalledTimes(deletions);
	});
});
