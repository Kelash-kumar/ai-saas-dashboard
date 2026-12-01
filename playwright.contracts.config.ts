import { defineConfig } from '@playwright/test';

/** Pure transport tests: no browser, database, web server or provider credentials. */
export default defineConfig({
    testDir: './tests/contracts',
    workers: 1,
    reporter: 'list',
    timeout: 10000,
});
