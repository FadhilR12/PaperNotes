import { Folder } from '$lib/models/folder.js';
import { Note } from '$lib/models/note.js';
import { Tag } from '$lib/models/tag.js';
import type { Actions, PageServerLoad } from './$types.js';

function messageFor(error: unknown): string {
	console.error('PaperNotes action failed:', error);
	if (error instanceof Error && error.message) return error.message;
	return 'Terjadi kesalahan saat menyimpan data. Silakan coba lagi.';
}

function formValue(formData: FormData, key: string): string {
	const value = formData.get(key);
	return typeof value === 'string' ? value.trim() : '';
}

type FolderOption = { id: string; name: string };

/**
 * Mencari folder yang namanya menjadi awalan argumen `/Folder`.
 * Nama terpanjang dicek lebih dulu agar "Kuliah S2" tidak tertangkap sebagai "Kuliah".
 */
function findFolderByPrefix(argument: string, folders: FolderOption[]): FolderOption | undefined {
	return [...folders]
		.sort((left, right) => right.name.length - left.name.length)
		.find((candidate) => {
			const prefix = argument.slice(0, candidate.name.length);
			return (
				prefix.toLowerCase() === candidate.name.toLowerCase() &&
				(argument.length === candidate.name.length || /\s/.test(argument[candidate.name.length]))
			);
		});
}

/** Memisahkan kata pertama (nama folder/tag) dari sisa teks yang menjadi isi catatan. */
function splitNameAndContent(argument: string): { name: string; content: string } {
	const separator = argument.search(/\s/);
	return {
		name: separator === -1 ? argument : argument.slice(0, separator),
		content: separator === -1 ? '' : argument.slice(separator).trim()
	};
}

function parseQuickCommand(value: string, folders: FolderOption[]) {
	if (!value.startsWith('/')) return null;
	const commandPattern = /\/(folder|newFolder|tags)\b/gi;
	const matches = [...value.matchAll(commandPattern)];
	if (!matches.length || matches[0].index !== 0) return null;

	let folderName: string | null = null;
	let targetFolderId: string | null = null;
	const tagNames: string[] = [];
	const contents: string[] = [];

	for (const [index, match] of matches.entries()) {
		const commandStart = match.index ?? 0;
		const start = commandStart + match[0].length;
		const end = matches[index + 1]?.index ?? value.length;
		const argument = value.slice(start, end).trim();
		const type = match[1].toLowerCase();

		if (type === 'folder') {
			const folder = findFolderByPrefix(argument, folders);
			if (!folder) {
				contents.push(value.slice(commandStart, end).trim());
				continue;
			}
			if (folderName || targetFolderId) {
				throw new Error('Gunakan satu command folder untuk setiap catatan.');
			}
			targetFolderId = folder.id;
			const content = argument.slice(folder.name.length).trim();
			if (content) contents.push(content);
			continue;
		}

		const { name, content } = splitNameAndContent(argument);

		if (!name) {
			throw new Error(
				type === 'tags'
					? 'Gunakan format /tags <nama-tag> [isi catatan].'
					: 'Gunakan format /newFolder <nama-folder> [isi catatan].'
			);
		}

		if (type === 'tags') {
			tagNames.push(name);
		} else {
			if (folderName || targetFolderId) {
				throw new Error('Gunakan satu command folder untuk setiap catatan.');
			}
			folderName = name;
		}
		if (content) contents.push(content);
	}

	if (!folderName && !targetFolderId && !tagNames.length) return null;
	return { folderName, targetFolderId, tagNames, content: contents.join('\n') };
}

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) return { note: [], folders: [], tags: [] };

	const userId = locals.user.id;
	const [folders, tags] = await Promise.all([
		Folder.findAllByUser(locals.pb, userId),
		Tag.findAllByUser(locals.pb, userId)
	]);
	const notes = await Note.findAllByUser(locals.pb, userId, tags);

	return {
		note: notes.map((note) => note.toObject()),
		folders: folders.map((folder) => folder.toObject()),
		tags: tags.map((tag) => tag.toObject())
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		if (!locals.user) return { success: false, message: 'Harap login terlebih dahulu.' };

		const formData = await request.formData();
		let title = formValue(formData, 'title');
		let desc = formValue(formData, 'desc');
		if (!title && !desc) return { success: false, message: 'Catatan tidak boleh kosong.' };
		let command: ReturnType<typeof parseQuickCommand> = null;
		try {
			const folders =
				desc.startsWith('/') && /\/folder\b/i.test(desc)
					? await Folder.findAllByUser(locals.pb, locals.user.id)
					: [];
			command = parseQuickCommand(desc, folders);
		} catch (error) {
			return { success: false, message: messageFor(error) };
		}

		if (command) {
			try {
				let folderId = command.targetFolderId ?? formValue(formData, 'folder');
				let tagInput = formValue(formData, 'tags');
				if (command.folderName) {
					const folder = await Folder.create(locals.pb, locals.user.id, command.folderName);
					folderId = folder.id;
				}
				for (const name of command.tagNames) {
					const tag = await Tag.findOrCreate(locals.pb, locals.user.id, name);
					tagInput = [tagInput, tag.name].filter(Boolean).join(', ');
				}

				if (!command.content) return { success: true, command: true };
				if (!title) title = Note.DEFAULT_TITLE;
				desc = command.content;
				await Note.create(locals.pb, locals.user.id, { title, desc }, folderId, tagInput);
				return { success: true, command: true };
			} catch (error) {
				return { success: false, message: messageFor(error) };
			}
		}

		if (!title) title = Note.DEFAULT_TITLE;
		if (!desc) desc = Note.DEFAULT_DESC;

		try {
			await Note.create(
				locals.pb,
				locals.user.id,
				{ title, desc },
				formValue(formData, 'folder'),
				formValue(formData, 'tags')
			);
			return { success: true };
		} catch (error) {
			return { success: false, message: messageFor(error) };
		}
	},

	update: async ({ request, locals }) => {
		if (!locals.user) return { success: false, message: 'Harap login terlebih dahulu.' };

		const formData = await request.formData();
		const id = formValue(formData, 'id');
		let title = formValue(formData, 'title');
		let desc = formValue(formData, 'desc');
		if (!id) return { success: false, message: 'ID catatan tidak ditemukan.' };
		if (!title && !desc) return { success: false, message: 'Catatan tidak boleh kosong.' };
		if (!title) title = Note.DEFAULT_TITLE;
		if (!desc) desc = Note.DEFAULT_DESC;

		try {
			const note = await Note.findById(locals.pb, locals.user.id, id);
			await note.update(
				locals.pb,
				locals.user.id,
				{ title, desc },
				formValue(formData, 'folder'),
				formValue(formData, 'tags')
			);
			return { success: true };
		} catch (error) {
			return { success: false, message: messageFor(error) };
		}
	},

	delete: async ({ request, locals }) => {
		if (!locals.user) return { success: false, message: 'Harap login terlebih dahulu.' };
		const id = formValue(await request.formData(), 'id');
		if (!id) return { success: false, message: 'ID catatan tidak ditemukan.' };

		try {
			const note = await Note.findById(locals.pb, locals.user.id, id);
			await note.delete(locals.pb);
			return { success: true };
		} catch (error) {
			return { success: false, message: messageFor(error) };
		}
	},

	createFolder: async ({ request, locals }) => {
		if (!locals.user) return { success: false, message: 'Harap login terlebih dahulu.' };
		const name = formValue(await request.formData(), 'name');
		if (!Folder.isValidName(name)) {
			return { success: false, message: 'Nama folder wajib diisi dan maksimal 100 karakter.' };
		}

		try {
			const folder = await Folder.create(locals.pb, locals.user.id, name);
			return { success: true, folderId: folder.id };
		} catch (error) {
			return { success: false, message: messageFor(error) };
		}
	},

	renameFolder: async ({ request, locals }) => {
		if (!locals.user) return { success: false, message: 'Harap login terlebih dahulu.' };
		const formData = await request.formData();
		const id = formValue(formData, 'id');
		const name = formValue(formData, 'name');
		if (!id || !Folder.isValidName(name)) {
			return { success: false, message: 'Nama folder wajib diisi dan maksimal 100 karakter.' };
		}

		try {
			const folder = await Folder.findById(locals.pb, locals.user.id, id);
			await folder.rename(locals.pb, name);
			return { success: true };
		} catch (error) {
			return { success: false, message: messageFor(error) };
		}
	},

	deleteFolder: async ({ request, locals }) => {
		if (!locals.user) return { success: false, message: 'Harap login terlebih dahulu.' };
		const id = formValue(await request.formData(), 'id');
		if (!id) return { success: false, message: 'ID folder tidak ditemukan.' };

		try {
			const folder = await Folder.findById(locals.pb, locals.user.id, id);
			await folder.delete(locals.pb);
			return { success: true };
		} catch (error) {
			return { success: false, message: messageFor(error) };
		}
	},

	history: async ({ request, locals }) => {
		if (!locals.user) return { success: false, message: 'Harap login terlebih dahulu.' };
		const noteId = formValue(await request.formData(), 'id');
		if (!noteId) return { success: false, message: 'ID catatan tidak ditemukan.' };

		try {
			const note = await Note.findById(locals.pb, locals.user.id, noteId);
			const versions = await note.getHistory(locals.pb);
			return { success: true, versions: versions.map((version) => version.toObject()) };
		} catch (error) {
			return { success: false, message: messageFor(error) };
		}
	},

	restoreVersion: async ({ request, locals }) => {
		if (!locals.user) return { success: false, message: 'Harap login terlebih dahulu.' };
		const formData = await request.formData();
		const noteId = formValue(formData, 'id');
		const versionId = formValue(formData, 'versionId');
		if (!noteId || !versionId) {
			return { success: false, message: 'Versi catatan tidak ditemukan.' };
		}

		try {
			const note = await Note.findById(locals.pb, locals.user.id, noteId);
			await note.restoreVersion(
				locals.pb,
				locals.user.id,
				versionId,
				formValue(formData, 'folder'),
				formValue(formData, 'tags')
			);
			return { success: true };
		} catch (error) {
			return { success: false, message: messageFor(error) };
		}
	}
};
