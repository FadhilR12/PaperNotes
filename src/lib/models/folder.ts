import PocketBase from 'pocketbase';
import type { Folder as FolderData } from '../repository/type.js';

type FolderRecord = {
	id: string;
	user: string;
	name: string;
	created: string;
};

export class Folder implements FolderData {
	static readonly MAX_NAME_LENGTH = 100;

	id: string;
	user: string;
	name: string;
	created_at: string;

	constructor(id: string, user: string, name: string, createdAt: string) {
		this.id = id;
		this.user = user;
		this.name = name;
		this.created_at = createdAt;
	}

	static fromRecord(record: FolderRecord): Folder {
		return new Folder(record.id, record.user, record.name, record.created);
	}

	static isValidName(name: string): boolean {
		return name.length > 0 && name.length <= Folder.MAX_NAME_LENGTH;
	}

	static async findAllByUser(pb: PocketBase, userId: string): Promise<Folder[]> {
		const records = await pb.collection('folders').getFullList<FolderRecord>({
			filter: pb.filter('user = {:userId}', { userId }),
			sort: 'name'
		});
		return records.map((record) => Folder.fromRecord(record));
	}

	static async findById(pb: PocketBase, userId: string, id: string): Promise<Folder> {
		const record = await pb.collection('folders').getOne<FolderRecord>(id);
		if (record.user !== userId) throw new Error('Folder tidak ditemukan.');
		return Folder.fromRecord(record);
	}

	static async create(pb: PocketBase, userId: string, name: string): Promise<Folder> {
		const folders = await Folder.findAllByUser(pb, userId);
		const existingNames = new Set(folders.map((folder) => folder.name));
		let uniqueName = name;
		let suffix = 2;
		while (existingNames.has(uniqueName)) {
			uniqueName = `${name} (${suffix})`;
			suffix += 1;
		}

		const record = await pb
			.collection('folders')
			.create<FolderRecord>({ name: uniqueName, user: userId });
		return Folder.fromRecord(record);
	}

	async rename(pb: PocketBase, name: string): Promise<void> {
		await pb.collection('folders').update(this.id, { name });
		this.name = name;
	}

	async delete(pb: PocketBase): Promise<void> {
		const notes = await pb.collection('notes').getFullList<{ id: string }>({
			filter: pb.filter('user = {:userId} && folder = {:folderId}', {
				userId: this.user,
				folderId: this.id
			})
		});
		for (const note of notes) {
			await pb.collection('notes').update(note.id, { folder: '' });
		}
		await pb.collection('folders').delete(this.id);
	}

	toObject(): FolderData {
		return { id: this.id, name: this.name, created_at: this.created_at };
	}
}
