/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { createContext } from 'react';

/**
 * True when the server saw no session cookie with this page load. While the browser still asks who the person is, a
 * guest's header can then show "Log in" at once. Never a right: a signed-in person is known by the user data alone.
 */
export const GuestVisitContext = createContext(false);
