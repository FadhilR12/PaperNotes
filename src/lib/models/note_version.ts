import PocketBase from 'pocketbase';
import type { NoteVersion as NoteVersionData } from '../repository/type.js';

export type NoteVersionRecord = {
	id: string;
	note_id: string;
	title: string;
	desc: string;
	created: string;
};

export class NoteVersion implements NoteVersionData {
	static readonly MAX_VERSIONS = 3;

	id: string;
	note_id: string;
	title: string;
	desc: string;
	created_at: string;

	constructor(id: string, noteId: string, title: string, desc: string, createdAt: string) {
		this.id = id;
		this.note_id = noteId;
		this.title = title;
		this.desc = desc;
		this.created_at = createdAt;
	}

	static fromRecord(record: NoteVersionRecord): NoteVersion {
		return new NoteVersion(record.id, record.note_id, record.title, record.desc, record.created);
	}

	static async createSnapshot(
		pb: PocketBase,
		noteId: string,
		title: string,
		desc: string
	): Promise<NoteVersion> {
		const record = await pb
			.collection('note_versions')
			.create<NoteVersionRecord>({ note_id: noteId, title, desc });
		return NoteVersion.fromRecord(record);
	}

	static async pruneOld(pb: PocketBase, noteId: string): Promise<void> {
		const versions = await pb.collection('note_versions').getFullList<NoteVersionRecord>({
			filter: pb.filter('note_id = {:noteId}', { noteId }),
			sort: '-created,-id'
		});
		for (const version of versions.slice(NoteVersion.MAX_VERSIONS)) {
			await pb.collection('note_versions').delete(version.id);
		}
	}

	static async findByNote(pb: PocketBase, noteId: string): Promise<NoteVersion[]> {
		const versions = await pb
			.collection('note_versions')
			.getList<NoteVersionRecord>(1, NoteVersion.MAX_VERSIONS, {
				filter: pb.filter('note_id = {:noteId}', { noteId }),
				sort: '-created,-id'
			});
		return versions.items.map((record) => NoteVersion.fromRecord(record));
	}

	static async findById(pb: PocketBase, noteId: string, versionId: string): Promise<NoteVersion> {
		const record = await pb.collection('note_versions').getOne<NoteVersionRecord>(versionId);
		if (record.note_id !== noteId) throw new Error('Versi catatan tidak ditemukan.');
		return NoteVersion.fromRecord(record);
	}

	toObject(): NoteVersionData {
		return { id: this.id, title: this.title, desc: this.desc, created_at: this.created_at };
	}
}
