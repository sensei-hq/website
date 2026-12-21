import { defineConfig } from 'vitest/config';

// Mapping-table tests for the platform detector; no browser.
export default defineConfig({
	test: {
		include: ['src/**/*.{test,spec}.ts'],
		environment: 'node',
	},
});
