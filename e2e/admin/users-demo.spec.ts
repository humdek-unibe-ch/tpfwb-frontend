/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Clickable Users demo (`/admin/dev-look/users`): list, view, filters, ticks and
 * the phone. Pictures go to `TPFWB_E2E_SHOTS` when that folder is set.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { createOwnAdmin, removeOwnAdmin, type IOwnAdmin } from '../utils/ownAdmin';
import { hideDevButton } from '../utils/devButton';
import { expect, pageShots, test } from '../utils/shots';
import { verticalScrollbars } from '../utils/scrollbars';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const DEMO = '/admin/dev-look/users';
const LAPTOP = { width: 1366, height: 768 };

let person: IOwnAdmin;

async function hidePortal(page: Page): Promise<void> {
  await hideDevButton(page);
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' }).catch(() => undefined);
}

async function signIn(page: Page): Promise<void> {
  const { loginKeyword } = adminCreds();
  await hidePortal(page);
  await gotoLogin(page, loginKeyword);
  await waitUntilSettled(page);
  await submitLogin(page, person.email, person.password, loginKeyword);
  await hidePortal(page);
}

async function openDemo(page: Page, address = DEMO): Promise<void> {
  await page.goto(address);
  await hidePortal(page);
  await expect(page.getByRole('heading', { name: 'Users' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Demo with made-up people. Nothing is saved.')).toBeVisible();
  await waitUntilSettled(page);
}

async function laptopShot(page: Page, state: string): Promise<void> {
  const previous = page.viewportSize();
  await page.setViewportSize(LAPTOP);
  await waitUntilSettled(page, undefined, undefined, 0);
  const folder = process.env.TPFWB_E2E_SHOTS;
  if (folder) {
    const file = path.join(folder, `users-demo-laptop-${state}.png`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, fullPage: true, style: 'nextjs-portal { display: none !important; }' });
  }
  if (previous) await page.setViewportSize(previous);
}

async function setMode(page: Page, mode: 'Light' | 'Dark'): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${person.name}`) }).click();
  const list = page.getByRole('dialog', { name: person.name });
  await expect(list).toBeVisible();
  const choices = list.getByRole('radiogroup', { name: 'Mode' });
  if (!(await choices.getByRole('radio', { name: mode }).isChecked())) {
    const saved = page.waitForResponse(
      (response) => response.request().method() === 'PUT' && new URL(response.url()).pathname === '/api/auth/user/display-settings',
    );
    await choices.getByText(mode, { exact: true }).click();
    expect((await saved).status()).toBe(200);
  }
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
}

async function expandMenu(page: Page): Promise<void> {
  const unfold = page.getByRole('button', { name: 'Expand menu' });
  if (await unfold.isVisible()) await unfold.click();
}

async function assertOneScrollbar(page: Page): Promise<void> {
  expect(await verticalScrollbars(page)).toBeLessThanOrEqual(1);
}

test.describe('Users demo', () => {
  test.skip(!isAdminConfigured(), 'QA admin credentials missing');
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(180_000);

  test.beforeAll(async () => {
    person = await createOwnAdmin();
  });

  test.afterAll(async () => {
    await removeOwnAdmin(person);
  });

  test('list and view', async ({ page }) => {
    await signIn(page);
    await openDemo(page);
    const shots = pageShots(page);

    await expect(page.getByText('3 test users hidden').first()).toBeVisible();
    await shots.take('users-demo', 'desktop', 'list');

    const search = page.getByRole('searchbox', { name: 'Search users' });
    await search.fill('lena');
    await search.press('Enter');
    await expect(page.getByText('Lena Brunner')).toBeVisible();
    await page.getByRole('button', { name: 'View Lena Brunner' }).click();
    await expect(page.getByRole('heading', { name: 'Lena Brunner' })).toBeVisible();
    await shots.take('users-demo', 'desktop', 'view');

    await setMode(page, 'Dark');
    await page.getByRole('button', { name: 'View Lena Brunner' }).click();
    await expect(page.getByRole('heading', { name: 'Lena Brunner' })).toBeVisible();
    await shots.take('users-demo', 'desktop', 'view-dark');
    await setMode(page, 'Light');
    await page.getByRole('button', { name: 'View Lena Brunner' }).click();
    await expect(page.getByRole('heading', { name: 'Lena Brunner' })).toBeVisible();

    await page.getByRole('button', { name: /^Filters(,|$)/ }).click();
    await expect(page.getByRole('button', { name: 'Close view' })).toBeHidden();
    await expect(page.getByRole('combobox', { name: 'Status' })).toBeVisible();
    await shots.take('users-demo', 'desktop', 'filters-open');

    await page.getByRole('button', { name: /^Filters(,|$)/ }).click();
    await search.fill('');
    await search.press('Enter');
    await expect(page.getByText('Ada Bauer').first()).toBeVisible();
    const viewButtons = page.getByRole('button', { name: /^View / });
    const firstName = (await viewButtons.nth(0).getAttribute('aria-label')) ?? '';
    const secondName = (await viewButtons.nth(1).getAttribute('aria-label')) ?? '';
    await viewButtons.nth(0).click();
    await expect(page.getByRole('heading', { name: firstName.replace(/^View /, '') })).toBeVisible();
    await viewButtons.nth(1).click();
    await expect(page.getByRole('heading', { name: secondName.replace(/^View /, '') })).toBeVisible();

    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^More actions for / }).first().click();
    await expect(page.getByRole('menuitem', { name: 'History', exact: true })).toBeVisible();
    await shots.take('users-demo', 'desktop', 'row-menu');
    await page.keyboard.press('Escape');

    await page.locator('[data-page-title-row]').getByRole('button', { name: 'Show', exact: true }).click();
    await search.fill('Test Participant');
    await search.press('Enter');
    await expect(page.getByText('Test Participant 1')).toBeVisible();
    await expect(page.getByText('Clock +3 days')).toBeVisible();
    await shots.take('users-demo', 'desktop', 'test-users-shown');
    await search.fill('');
    await search.press('Enter');

    await expect(page.locator('[data-page-title-row]').getByRole('button', { name: 'Show', exact: true })).toHaveCount(0);
    const dots = page.getByRole('button', { name: /^More actions for / });
    await dots.first().click();
    const block = page.getByRole('menuitem', { name: 'Block user' });
    if (await block.isVisible()) {
      await block.click();
      await expect(page.getByRole('button', { name: 'Block user' })).toBeVisible();
      await shots.take('users-demo', 'desktop', 'block-question');
      await page.getByRole('button', { name: 'Cancel' }).click();
    } else {
      await page.keyboard.press('Escape');
    }

    await page.getByLabel('Few rights').check();
    await expect(page.getByRole('button', { name: 'Add User' })).toHaveCount(0);
    await expect(page.getByRole('checkbox', { name: /Select / })).toHaveCount(0);
    await page.getByRole('button', { name: /^More actions for / }).first().click();
    await expect(page.getByRole('menuitem')).toHaveText(['History', 'Membership history']);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^View / }).first().click();
    await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
    await shots.take('users-demo', 'desktop', 'few-rights');
    await page.keyboard.press('Escape');
    await page.getByLabel('Few rights').uncheck();

    await search.fill('zzzznomatch');
    await search.press('Enter');
    await expect(page.getByText('No users found')).toBeVisible();
    await shots.take('users-demo', 'desktop', 'empty');

    await openDemo(page);
    await expandMenu(page);
    await page.setViewportSize(LAPTOP);
    await page.getByRole('button', { name: /^View / }).first().click();
    await page.getByRole('button', { name: /^More actions for / }).first().click();
    const viewBox = await page.getByRole('dialog', { name: /.+/ }).boundingBox();
    expect(viewBox).toBeTruthy();
    const rows = page.locator('tbody tr[class], tbody tr');
    const count = await rows.count();
    for (let index = 0; index < count; index += 1) {
      const row = rows.nth(index);
      if (!(await row.isVisible())) continue;
      const cells = row.locator('td');
      if ((await cells.count()) < 4) continue;
      for (const cellIndex of [0, 1, 2, 3]) {
        const box = await cells.nth(cellIndex).boundingBox();
        if (!box || !viewBox) continue;
        expect(box.x + box.width).toBeLessThanOrEqual(viewBox.x + 1);
      }
    }
    await laptopShot(page, 'list-view');
    expect(shots.problems()).toEqual([]);
  });

  test('filters', async ({ page }) => {
    await signIn(page);
    await openDemo(page, `${DEMO}?size=50`);
    const shots = pageShots(page);

    await page.getByRole('button', { name: /^Filters(,|$)/ }).click();
    await expect(page.getByRole('combobox', { name: 'Status' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Active' }).click();
    await page.getByRole('button', { name: 'Apply Filters' }).click();
    await waitUntilSettled(page);

    for (const size of [
      { width: 1440, height: 900 },
      LAPTOP,
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(size);
      await waitUntilSettled(page);
      await assertOneScrollbar(page);
      await page.getByRole('button', { name: /^Filters(,|$)/ }).click();
      await waitUntilSettled(page);
      await assertOneScrollbar(page);
      const view = page.getByRole('button', { name: /^View / }).first();
      if (await view.isVisible()) {
        await view.click();
        await waitUntilSettled(page);
        await assertOneScrollbar(page);
        await page.keyboard.press('Escape');
      }
      await page.getByRole('button', { name: /^Filters(,|$)/ }).click();
      await waitUntilSettled(page);
      await assertOneScrollbar(page);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await shots.take('users-demo', 'desktop', 'filters');
    expect(shots.problems()).toEqual([]);
  });

  test('ticking', async ({ page }) => {
    await signIn(page);
    await openDemo(page);
    const shots = pageShots(page);

    const firstRow = page.locator('tbody tr').first();
    const before = await firstRow.boundingBox();
    expect(before).toBeTruthy();
    await page.locator('tbody').getByRole('checkbox').first().check();
    await expect(page.getByText('1 user selected')).toBeVisible();
    const after = await firstRow.boundingBox();
    expect(after).toBeTruthy();
    expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(1);

    await page.locator('tbody').getByRole('checkbox').nth(1).check();
    await page.locator('tbody').getByRole('checkbox').nth(2).check();
    await expect(page.getByText('3 users selected')).toBeVisible();
    await shots.take('users-demo', 'desktop', 'three-ticked');
    expect(shots.problems()).toEqual([]);
  });

  test('phone', async ({ page }) => {
    await signIn(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await openDemo(page);
    const shots = pageShots(page);

    await page.getByRole('button', { name: /^Filters(,|$)/ }).click();
    await page.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Active' }).click();
    await page.getByRole('button', { name: 'Apply Filters' }).click();
    await page.getByRole('button', { name: /^Filters(,|$)/ }).click();
    await waitUntilSettled(page);
    await shots.take('users-demo', 'phone', 'one-filter');

    await page.getByRole('button', { name: 'More title actions' }).click();
    await shots.take('users-demo', 'phone', 'title-dots');
    await page.getByRole('menuitem', { name: 'Select' }).click();
    await page.getByRole('checkbox', { name: /^Select (?!all)/ }).nth(0).check();
    await page.getByRole('checkbox', { name: /^Select (?!all)/ }).nth(1).check();
    await expect(page.getByText('2 selected')).toBeVisible();
    await shots.take('users-demo', 'phone', 'two-ticked');
    await page.getByRole('button', { name: 'Clear selection' }).click();

    await page.getByRole('button', { name: /^More actions for / }).first().click();
    await page.getByRole('menuitem', { name: 'View' }).click();
    await expect(page.getByRole('button', { name: 'Close view' })).toBeVisible();
    await shots.take('users-demo', 'phone', 'view');
    expect(shots.problems()).toEqual([]);
  });
});
