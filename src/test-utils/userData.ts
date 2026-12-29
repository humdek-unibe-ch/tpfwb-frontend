/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IDisplaySettings } from '@tpfwb/shared';
import type { IUserDataResponse } from '../types/auth/jwt-payload.types';
import { apiEnvelope } from './msw/createHandlers';

/** The display settings of a person who never chose anything. */
export const DEFAULT_DISPLAY: IDisplaySettings = {
    color_scheme: null,
    admin: { layout: 'rail', accent: 'ink', menu_collapsed: false, shade_branch: false },
};

/** The user-data answer of a signed-in person with these display settings. */
export function userDataEnvelope(display: IDisplaySettings = DEFAULT_DISPLAY): IUserDataResponse {
    return apiEnvelope({
        id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b00',
        email: 'qa.admin@tpfwb.test',
        name: 'QA Admin',
        permissions: ['admin.access'],
        roles: [],
        groups: [],
        display,
    } as unknown as IUserDataResponse['data']);
}
