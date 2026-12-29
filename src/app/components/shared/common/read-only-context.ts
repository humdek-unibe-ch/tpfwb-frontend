/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { createContext, useContext } from 'react';

/**
 * Set inside a block of fields that may only be read. A disabled `fieldset` stops inputs, selects and buttons; the
 * text and code editors are no form controls, so they ask here.
 */
export const ReadOnlyContext = createContext(false);

export function useIsReadOnly(): boolean {
    return useContext(ReadOnlyContext);
}
