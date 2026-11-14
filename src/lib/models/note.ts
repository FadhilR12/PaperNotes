import PocketBase from 'pocketbase';
import type { Note as NoteData } from '../repository/type.js';
import { Folder } from './folder.js';
import { NoteVersion } from './note_version.js';
import { Tag } from './tag.js';

type NoteRecord = {
	id: string;
	user: string;
	folder: string;
	title: string;
	desc: string;
	created: string;
};

export type NoteInput = Pick<NoteData, 'title' | 'desc'>;

export class Note implements NoteData {
	static readonly DEFAULT_TITLE = 'Catatan tanpa judul';
	static readonly DEFAULT_DESC = 'Sebuah pemikiran yang baru saja ditulis.';

	id: string;
	user: string;
	title: string;
	desc: string;
	created_at: string;
	folder_id: string;
	tags: Tag[];

	constructor(record: NoteRecord, tags: Tag[] = []) {
		this.id = record.id;
		this.user = record.user;
		this.title = record.title;
		this.desc = record.desc;
		this.created_at = record.created;
		this.folder_id = record.folder ?? '';
		this.tags = tags;
	}

	private static async resolveFolderId(
		pb: PocketBase,
		userId: string,
		folderId: string
	): Promise<string> {
		if (!folderId) return '';
		const folder = await Folder.findById(pb, userId, folderId);
		return folder.id;
	}

	static async findAllByUser(pb: PocketBase, userId: string, tags: Tag[]): Promise<Note[]> {
		const records = await pb.collection('notes').getFullList<NoteRecord>({
			filter: pb.filter('user = {:userId}', { userId }),
			sort: '-created'
		});
		const tagsByNote = records.length
			? await Tag.findByUserGroupedByNote(pb, userId, tags)
			: new Map<string, Tag[]>();
		return records.map((record) => new Note(record, tagsByNote.get(record.id) ?? []));
	}

	static async findById(pb: PocketBase, userId: string, id: string): Promise<Note> {
		const record = await pb.collection('notes').getOne<NoteRecord>(id);
		if (record.user !== userId) throw new Error('Catatan tidak ditemukan.');
		return new Note(record);
	}

	static async create(
		pb: PocketBase,
		userId: string,
		data: NoteInput,
		folderId: string,
		tagInput: string
	): Promise<Note> {
		const tagNames = Tag.parseNames(tagInput);
		const folder = await Note.resolveFolderId(pb, userId, folderId);
		const record = await pb.collection('notes').create<NoteRecord>({
			title: data.title,
			desc: data.desc,
			user: userId,
			folder
		});

		await Tag.syncForNote(pb, userId, record.id, tagNames);
		return new Note(record);
	}

	async update(
		pb: PocketBase,
		userId: string,
		data: NoteInput,
		folderId: string,
		tagInput: string
	): Promise<void> {
		const tagNames = Tag.parseNames(tagInput);
		const folder = await Note.resolveFolderId(pb, userId, folderId);
		const changed = this.title !== data.title || this.desc !== data.desc;

		await pb.collection('notes').update(this.id, {
			title: data.title,
			desc: data.desc,
			folder
		});

		if (changed) {
			await NoteVersion.createSnapshot(pb, this.id, this.title, this.desc);
			await NoteVersion.pruneOld(pb, this.id);
		}

		this.title = data.title;
		this.desc = data.desc;
		this.folder_id = folder;
		await Tag.syncForNote(pb, userId, this.id, tagNames);
	}

	async delete(pb: PocketBase): Promise<void> {
		await pb.collection('notes').delete(this.id);
	}

	async getHistory(pb: PocketBase): Promise<NoteVersion[]> {
		return NoteVersion.findByNote(pb, this.id);
	}

	async restoreVersion(
		pb: PocketBase,
		userId: string,
		versionId: string,
		folderId: string,
		tagInput: string
	): Promise<void> {
		const version = await NoteVersion.findById(pb, this.id, versionId);
		await this.update(pb, userId, { title: version.title, desc: version.desc }, folderId, tagInput);
	}

	toObject(): NoteData {
		return {
			id: this.id,
			title: this.title,
			desc: this.desc,
			created_at: this.created_at,
			folder_id: this.folder_id,
			tags: this.tags.map((tag) => tag.toObject())
		};
	}
}
