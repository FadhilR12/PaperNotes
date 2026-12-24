import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

export default mergeConfig(
	viteConfig,
	defineConfig({
		test: {
			restoreMocks: true,
			projects: [
				{
					extends: true,
					test: {
						name: 'unit',
						include: ['tests/unit/**/*.test.ts'],
						setupFiles: ['tests/helpers/setup.ts']
					}
				},
				{
					extends: true,
					test: {
						name: 'integration',
						include: ['tests/integration/**/*.test.ts'],
						setupFiles: ['tests/helpers/setup.ts'],
						globalSetup: ['tests/helpers/global_setup.ts']
					}
				}
			]
		}
	})
);
