import { defineConfig } from 'vitest/config';

// Unit tests for the Worker's tick; no Workers runtime needed.
export default defineConfig({
	test: {
		include: ['src/**/*.{test,spec}.ts'],
		environment: 'node',
	},
});
