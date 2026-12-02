import { expect, test } from '@playwright/test';

test('first chatbot creation retries without duplicating its workspace and preserves edits between customization sections', async ({ page }) => {
    const login = await page.request.post('/api/session/login', {
        headers: { Origin: 'http://127.0.0.1:3101' },
        data: { email: process.env.TEST_USER_EMAIL, password: process.env.TEST_PASSWORD, portal: 'user' },
    });
    expect(login.ok()).toBeTruthy();
    let workspaceCreations = 0;
    let botAttempts = 0;
    await page.route('**/api/workspaces', async (route) => {
        if (route.request().method() === 'POST') workspaceCreations++;
        await route.continue();
    });
    await page.route('**/api/workspaces/*/bots', async (route) => {
        if (route.request().method() === 'POST' && ++botAttempts === 1) {
            await route.fulfill({ status: 503, json: { message: 'Temporary creation failure. Please retry.' } });
        } else await route.continue();
    });
    await page.goto('/workspaces');
    await page.getByLabel('Chatbot name', { exact: true }).fill('Helpful assistant');
    await page.getByRole('button', { name: 'Create chatbot', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Temporary creation failure' })).toBeVisible();
    await page.getByRole('button', { name: 'Create chatbot', exact: true }).click();
    await expect(page).toHaveURL(/\/w\/[^/]+\/bots\/[^/]+\/knowledge$/);
    expect(workspaceCreations).toBe(1);
    expect(botAttempts).toBe(2);
    await expect(page.getByRole('button', { name: /Questions & answers/ })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /Questions & answers/ }).click();
    const sourceDialog = page.getByRole('dialog');
    await sourceDialog.getByLabel('Title', { exact: true }).fill('Returns policy');
    await sourceDialog.getByLabel('Question', { exact: true }).fill('How do I return my order?');
    await sourceDialog.getByLabel('Answer', { exact: true }).fill('Contact our support team within 30 days.');
    await expect(sourceDialog.getByLabel('Question and answer preview')).toContainText('Contact our support team within 30 days.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await sourceDialog.getByRole('button', { name: 'Add knowledge', exact: true }).click();
    await expect(sourceDialog).toHaveCount(0);
    await page.getByLabel('Search sources', { exact: true }).fill('no matching source');
    await expect(page.getByRole('heading', { name: 'No matching sources' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByRole('button', { name: 'Returns policy', exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Website Learn/ }).click();
    await expect(sourceDialog.getByLabel('Website setup')).toContainText('Choose pages');
    await sourceDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.setViewportSize({ width: 1440, height: 1000 });
    const nav = page.getByRole('navigation', { name: 'Chatbot navigation' });
    await nav.getByRole('link', { name: 'Customize', exact: true }).click();
    await expect(page.getByLabel('Chatbot name', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Answers', exact: true }).click();
    await page.getByLabel('Chatbot name', { exact: true }).fill('Updated assistant');
    await page.getByRole('button', { name: 'Appearance', exact: true }).click();
    await page.getByRole('button', { name: 'Violet accent', exact: true }).click();
    await page.getByRole('button', { name: 'Answers', exact: true }).click();
    await expect(page.getByLabel('Chatbot name', { exact: true })).toHaveValue('Updated assistant');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Updated assistant', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Violet accent', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await nav.getByRole('link', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('button', { name: /Share a link/ })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /Website widget/ }).click();
    await expect(page.getByRole('button', { name: /Website widget/ })).toHaveAttribute('aria-pressed', 'true');
});

test('a workspace viewer can inspect customization without editing or publishing', async ({ page, context }) => {
    await context.addCookies(JSON.parse(process.env.TEST_ADMIN_COOKIES!));
    const headers = { Origin: 'http://127.0.0.1:3101' };
    const workspaceResponse = await page.request.post('/api/workspaces', { headers, data: { name: 'Viewer UI checks' } });
    expect(workspaceResponse.ok()).toBeTruthy();
    const { data: workspace } = await workspaceResponse.json();
    const { data: models } = await (await page.request.get(`/api/workspaces/${workspace.id}/models`)).json();
    const botResponse = await page.request.post(`/api/workspaces/${workspace.id}/bots`, { headers, data: { name: 'View only assistant', modelKey: models[0].key } });
    expect(botResponse.ok()).toBeTruthy();
    const { data: bot } = await botResponse.json();
    const member = await page.request.post(`/api/workspaces/${workspace.id}/members`, { headers, data: { email: process.env.TEST_READER_EMAIL, role: 'viewer' } });
    expect(member.ok()).toBeTruthy();
    await context.clearCookies();
    await context.addCookies(JSON.parse(process.env.TEST_READER_COOKIES!));
    await page.goto(`/w/${workspace.id}/bots/${bot.id}/settings`);
    await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Match workspace theme', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Answers', exact: true }).click();
    await expect(page.getByLabel('Chatbot name', { exact: true })).toBeDisabled();
    await page.getByRole('navigation', { name: 'Chatbot navigation' }).getByRole('link', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Publish chatbot', exact: true })).toBeDisabled();
});
