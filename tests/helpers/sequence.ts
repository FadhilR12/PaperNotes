import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect } from 'vitest';
import { Folder } from '$lib/models/folder.js';
import { Note } from '$lib/models/note.js';
import { NoteVersion } from '$lib/models/note_version.js';
import { Tag } from '$lib/models/tag.js';
import { User } from '$lib/models/user.js';

/**
 * Merekam pemanggilan method antar class saat test berjalan, lalu mencocokkannya
 * dengan pesan di docs/sequence_diagram/*.mmd. Formatnya "PEMANGGIL->PENERIMA.method",
 * memakai nama participant di diagram (PS, NT, TG, FD, NV, US).
 */
const PARTICIPANTS = { US: User, NT: Note, TG: Tag, FD: Folder, NV: NoteVersion };

const caller = new AsyncLocalStorage<string>();
let trace: string[] = [];

type Method = (...args: unknown[]) => unknown;

function wrapMethods(target: object, participant: string) {
	for (const name of Object.getOwnPropertyNames(target)) {
		const descriptor = Object.getOwnPropertyDescriptor(target, name);
		if (name === 'constructor' || typeof descriptor?.value !== 'function') continue;
		const original = descriptor.value as Method;
		Object.defineProperty(target, name, {
			...descriptor,
			value: function (this: unknown, ...args: unknown[]) {
				trace.push(`${caller.getStore() ?? 'PS'}->${participant}.${name}`);
				return caller.run(participant, () => original.apply(this, args));
			}
		});
	}
}

for (const [participant, model] of Object.entries(PARTICIPANTS)) {
	wrapMethods(model, participant);
	wrapMethods(model.prototype, participant);
}

export function resetTrace() {
	trace = [];
}

/** Mencatat pemanggilan action atau load di +page.server.ts. */
export function recordPageCall(name: string) {
	trace.push(`PS->PS.${name}`);
}

function readDiagram(name: string): string[] {
	const source = readFileSync(resolve('docs/sequence_diagram', `${name}.mmd`), 'utf8');
	return [...source.matchAll(/^\s*(\w+)->>(\w+):\s*(\w+)\(/gm)].map(
		([, from, to, method]) => `${from}->${to}.${method}`
	);
}

function isSelfCall(call: string): boolean {
	const [from, to] = call.split(/->|\./);
	return from === to;
}

type SequenceOptions = {
	/** Pesan di blok opt/alt yang tidak dijalankan skenario ini (kemunculan pertama dilewati). */
	tanpa?: string[];
	/** Pemanggilan yang ada di kode tetapi belum digambar di diagram. */
	belumDigambar?: string[];
};

export function expectSequence(
	diagram: string,
	{ tanpa = [], belumDigambar = [] }: SequenceOptions = {}
) {
	const drawn = readDiagram(diagram);
	expect(drawn.length, `${diagram}.mmd tidak berisi pesan`).toBeGreaterThan(0);

	for (const call of belumDigambar) {
		expect(drawn, `${call} sudah digambar, hapus dari belumDigambar`).not.toContain(call);
		expect(trace).toContain(call);
	}

	// parseQuickCommand adalah fungsi privat modul, jadi tidak bisa direkam.
	// Hasilnya diuji di tests/unit/quick_command.test.ts.
	const expected = drawn.filter((call) => call !== 'PS->PS.parseQuickCommand');
	for (const call of tanpa) {
		const index = expected.indexOf(call);
		expect(index, `${call} tidak ada di ${diagram}.mmd`).toBeGreaterThanOrEqual(0);
		expected.splice(index, 1);
	}

	const actual = trace
		// Self-call pembantu (misalnya fromRecord) memang tidak digambar.
		.filter((call) => !isSelfCall(call) || drawn.includes(call))
		// Konversi tag di dalam Note.toObject() juga tidak digambar.
		.filter((call) => call !== 'NT->TG.toObject')
		.filter((call) => !belumDigambar.includes(call))
		// Pemanggilan berulang untuk tiap item digambar satu kali.
		.filter((call, index, calls) => call !== calls[index - 1]);

	expect(actual).toEqual(expected);
}
