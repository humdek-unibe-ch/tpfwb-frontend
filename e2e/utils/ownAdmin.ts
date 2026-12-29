/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { expect } from '@playwright/test';
import { BackendPersona, createAccount, SYNC_PASSWORD } from './liveSync';
import { runId } from './runId';
import { adminCreds } from './targets';

const NAME_PREFIX = 'qa.look.';

/**
 * An administrator of a spec's own. How the admin looks (menu, colour, mode) belongs to the account, so a spec that
 * changes it with the shared QA admin would change it for everybody else on the same stack, and they for the spec.
 */
export interface IOwnAdmin {
    id: number;
    email: string;
    password: string;
    /** The display name: the button at the foot of the menu starts with it. */
    name: string;
}

export async function createOwnAdmin(): Promise<IOwnAdmin> {
    const admin = await BackendPersona.login(adminCreds().email, adminCreds().password);
    const { roles } = await admin.ok<{ roles: Array<{ id: number; name: string }> }>('GET', '/admin/roles?pageSize=200&search=admin');
    const role = roles.find((candidate) => candidate.name === 'admin');
    expect(role, 'the built-in role admin').toBeDefined();
    const name = `${NAME_PREFIX}${runId('a').split('_').pop() ?? ''}`;
    const email = `${name}@tpfwb.test`;
    const { id } = await createAccount(admin, email, { roleIds: [(role as { id: number }).id] });
    return { id, email, password: SYNC_PASSWORD, name };
}

export async function removeOwnAdmin(own: IOwnAdmin | undefined): Promise<void> {
    if (!own) return;
    const admin = await BackendPersona.login(adminCreds().email, adminCreds().password);
    await admin.call('DELETE', `/admin/users/${own.id}`);
}
