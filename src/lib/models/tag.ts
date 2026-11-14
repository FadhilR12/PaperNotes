import PocketBase from 'pocketbase';
import type { Tag as TagData } from '../repository/type.js';

type TagRecord = {
	id: string;
	name: string;
};

type NoteTagRecord = {
	id: string;
	note_id: string;
	tag_id: string;
};

export class Tag implements TagData {
	static readonly MAX_TAGS = 10;
	static readonly MAX_LENGTH = 50;

	id: string;
	name: string;

	constructor(id: string, name: string) {
		this.id = id;
		this.name = name;
	}

	static fromRecord(record: TagRecord): Tag {
		return new Tag(record.id, record.name);
	}

	static normalizeName(name: string): string {
		return name.trim().toLowerCase();
	}

	static parseNames(input: string): string[] {
		const names = input
			.split(',')
			.map((name) => Tag.normalizeName(name))
			.filter(Boolean);

		if (names.length > Tag.MAX_TAGS || names.some((name) => name.length > Tag.MAX_LENGTH)) {
			throw new Error(
				`Gunakan maksimal ${Tag.MAX_TAGS} tag, masing-masing maksimal ${Tag.MAX_LENGTH} karakter.`
			);
		}

		return [...new Set(names)];
	}

	static async findAllByUser(pb: PocketBase, userId: string): Promise<Tag[]> {
		const records = await pb.collection('tags').getFullList<TagRecord>({
			filter: pb.filter('user = {:userId}', { userId }),
			sort: 'name'
		});
		return records.map((record) => Tag.fromRecord(record));
	}

	static async findByUserGroupedByNote(
		pb: PocketBase,
		userId: string,
		tags: Tag[]
	): Promise<Map<string, Tag[]>> {
		const tagById = new Map(tags.map((tag) => [tag.id, tag]));
		const relations = await pb.collection('note_tags').getFullList<NoteTagRecord>({
			filter: pb.filter('note_id.user = {:userId}', { userId })
		});
		const tagsByNote = new Map<string, Tag[]>();

		for (const relation of relations) {
			const tag = tagById.get(relation.tag_id);
			if (!tag) continue;
			const list = tagsByNote.get(relation.note_id) ?? [];
			list.push(tag);
			tagsByNote.set(relation.note_id, list);
		}

		return tagsByNote;
	}

	static async findOrCreate(pb: PocketBase, userId: string, name: string): Promise<Tag> {
		const normalizedName = Tag.normalizeName(name);
		if (!normalizedName || normalizedName.length > Tag.MAX_LENGTH) {
			throw new Error(`Nama tag wajib diisi dan maksimal ${Tag.MAX_LENGTH} karakter.`);
		}

		const tags = await Tag.findAllByUser(pb, userId);
		const existing = tags.find((tag) => tag.name === normalizedName);
		if (existing) return existing;

		const record = await pb
			.collection('tags')
			.create<TagRecord>({ name: normalizedName, user: userId });
		return Tag.fromRecord(record);
	}

	static async syncForNote(
		pb: PocketBase,
		userId: string,
		noteId: string,
		names: string[]
	): Promise<void> {
		const [tags, relations] = await Promise.all([
			Tag.findAllByUser(pb, userId),
			pb.collection('note_tags').getFullList<NoteTagRecord>({
				filter: pb.filter('note_id = {:noteId}', { noteId })
			})
		]);

		const tagsByName = new Map(tags.map((tag) => [tag.name, tag]));
		const existingTagIds = new Set(relations.map((relation) => relation.tag_id));
		const desiredTags: Tag[] = [];

		for (const name of names) {
			let tag = tagsByName.get(name);
			if (!tag) {
				tag = Tag.fromRecord(await pb.collection('tags').create<TagRecord>({ name, user: userId }));
				tagsByName.set(name, tag);
			}
			desiredTags.push(tag);
		}

		const desiredTagIds = new Set(desiredTags.map((tag) => tag.id));
		for (const tag of desiredTags) {
			if (existingTagIds.has(tag.id)) continue;
			await pb.collection('note_tags').create({ note_id: noteId, tag_id: tag.id });
		}

		const removedTags: Tag[] = [];
		for (const relation of relations) {
			if (desiredTagIds.has(relation.tag_id)) continue;
			await pb.collection('note_tags').delete(relation.id);
			const tag = tags.find((item) => item.id === relation.tag_id);
			if (tag) removedTags.push(tag);
		}

		for (const tag of removedTags) {
			await tag.deleteIfUnused(pb);
		}
	}

	async deleteIfUnused(pb: PocketBase): Promise<void> {
		const remaining = await pb.collection('note_tags').getList(1, 1, {
			filter: pb.filter('tag_id = {:tagId}', { tagId: this.id })
		});
		if (remaining.totalItems === 0) {
			await pb.collection('tags').delete(this.id);
		}
	}

	toObject(): TagData {
		return { id: this.id, name: this.name };
	}
}
