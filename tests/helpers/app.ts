import { isActionFailure, isRedirect, type Cookies } from '@sveltejs/kit';
import PocketBase from 'pocketbase';
import { actions as dashboardActions, load } from '../../src/routes/+page.server.js';
import { actions as loginActions } from '../../src/routes/login/+page.server.js';
import { actions as logoutActions } from '../../src/routes/logout/+page.server.js';
import { actions as signupActions } from '../../src/routes/signup/+page.server.js';
import type { Folder, Note, NoteVersion, Tag } from '$lib/repository/type.js';
import { DEAD_PB_URL, INTEGRATION_PB_URL, PASSWORD, uniqueEmail } from './config.js';
import { recordPageCall, resetTrace } from './sequence.js';

type Fields = Record<string, string>;
type CookieOptions = { httpOnly?: boolean; maxAge?: number; path?: string };
type AnyAction = (event: never) => unknown;

export type DashboardData = { note: Note[]; folders: Folder[]; tags: Tag[] };
export type ActionBody = {
	success?: boolean;
	message?: string;
	command?: boolean;
	folderId?: string;
	versions?: NoteVersion[];
	data?: Fields;
	errors?: Record<string, string[]>;
};
export type ActionResult =
	| { type: 'redirect'; status: number; location: string }
	| { type: 'failure'; status: number; data: ActionBody }
	| { type: 'success'; data: ActionBody };

/** Satu browser: menyimpan cookie dan koneksi PocketBase, lalu memanggil action seperti SvelteKit. */
export class AppClient {
	readonly jar = new Map<string, { value: string; options: CookieOptions }>();
	pb: PocketBase;

	constructor(url = INTEGRATION_PB_URL) {
		this.pb = new PocketBase(url);
	}

	/** Membuat akun baru yang sudah login dan mengosongkan rekaman sequence. */
	static async loggedIn(): Promise<AppClient> {
		const app = new AppClient();
		await app.signup({ name: 'Penguji', email: uniqueEmail(), password: PASSWORD, terms: 'on' });
		resetTrace();
		return app;
	}

	get cookies(): Cookies {
		return {
			get: (name: string) => this.jar.get(name)?.value,
			set: (name: string, value: string, options: CookieOptions) =>
				void this.jar.set(name, { value, options }),
			delete: (name: string) => void this.jar.delete(name)
		} as unknown as Cookies;
	}

	private get locals() {
		return { pb: this.pb, user: this.pb.authStore.record };
	}

	/** Memutus koneksi database tanpa menghapus sesi login. */
	disconnect() {
		const { token, record } = this.pb.authStore;
		this.pb = new PocketBase(DEAD_PB_URL);
		this.pb.authStore.save(token, record);
	}

	private async run(action: AnyAction, name: string, fields: Fields): Promise<ActionResult> {
		recordPageCall(name);
		const body = new FormData();
		for (const [key, value] of Object.entries(fields)) body.set(key, value);
		const request = new Request('http://localhost/', { method: 'POST', body });

		try {
			const event = { request, locals: this.locals, cookies: this.cookies };
			const result = await action(event as never);
			if (isActionFailure(result)) {
				return {
					type: 'failure',
					status: result.status,
					data: result.data as unknown as ActionBody
				};
			}
			return { type: 'success', data: result as ActionBody };
		} catch (error) {
			if (!isRedirect(error)) throw error;
			return { type: 'redirect', status: error.status, location: error.location };
		}
	}

	signup(fields: Fields) {
		return this.run(signupActions.create as AnyAction, 'create', fields);
	}

	login(fields: Fields) {
		return this.run(loginActions.default as AnyAction, 'default', fields);
	}

	logout() {
		return this.run(logoutActions.default as AnyAction, 'default', {});
	}

	/** Memanggil action dashboard, misalnya `action('create', { title })` untuk `?/create`. */
	async action(name: keyof typeof dashboardActions & string, fields: Fields): Promise<ActionBody> {
		const result = await this.run(dashboardActions[name] as AnyAction, name, fields);
		if (result.type !== 'success') throw new Error(`Action ${name} berakhir ${result.type}`);
		return result.data;
	}

	async load(): Promise<DashboardData> {
		recordPageCall('load');
		return (await load({ locals: this.locals } as never)) as DashboardData;
	}
}
