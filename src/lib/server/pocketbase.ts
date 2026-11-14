import { env } from '$env/dynamic/private';
import PocketBase from 'pocketbase';

export class PocketBaseFactory {
	static readonly DEFAULT_URL = 'http://127.0.0.1:8090';

	static create(): PocketBase {
		return new PocketBase(env.POCKETBASE_URL ?? PocketBaseFactory.DEFAULT_URL);
	}
}
