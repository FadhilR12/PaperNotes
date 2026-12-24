export const INTEGRATION_PB_PORT = 8091;

export const INTEGRATION_PB_URL = `http://127.0.0.1:${INTEGRATION_PB_PORT}`;

/** Alamat tanpa server, untuk mensimulasikan database yang terputus. */
export const DEAD_PB_URL = 'http://127.0.0.1:9';

export const PASSWORD = 'rahasia123';

let counter = 0;
export function uniqueEmail(): string {
	counter += 1;
	return `uji-${Date.now()}-${process.pid}-${counter}@example.com`;
}
