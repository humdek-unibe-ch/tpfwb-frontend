/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/** Bits of the per-table grant the server sends as a whole number (`crud: 15` = everything). */
const CRUD_UPDATE_BIT = 4;
const CRUD_DELETE_BIT = 8;

/**
 * Whether the per-table grant allows one bit. The server sends the grant as a bit mask (create 1, read 2,
 * update 4, delete 8); the written API reference shows it as a string of four `0`/`1` digits (create, read,
 * update, delete). Both are understood, so a change of either side cannot crash the data browser.
 */
function dataTableCrudAllowsBit(crud: number | string | null | undefined, bit: number, digitIndex: number): boolean {
    if (typeof crud === 'number') {
        return Number.isInteger(crud) && (crud & bit) === bit;
    }
    if (typeof crud === 'string') {
        if (/^[01]{4}$/.test(crud)) {
            return crud.charAt(digitIndex) === '1';
        }
        const mask = Number(crud);
        return crud.trim() !== '' && Number.isInteger(mask) && (mask & bit) === bit;
    }
    return false;
}

/**
 * Whether the per-table grant allows update. The server sends the grant as a bit mask (create 1, read 2,
 * update 4, delete 8); the written API reference shows it as a string of four `0`/`1` digits (create, read,
 * update, delete). Both are understood, so a change of either side cannot crash the data browser.
 */
export function dataTableCrudAllowsUpdate(crud: number | string | null | undefined): boolean {
    return dataTableCrudAllowsBit(crud, CRUD_UPDATE_BIT, 2);
}

/**
 * Whether the per-table grant allows delete. Bit 8, or the fourth digit of the text form.
 */
export function dataTableCrudAllowsDelete(crud: number | string | null | undefined): boolean {
    return dataTableCrudAllowsBit(crud, CRUD_DELETE_BIT, 3);
}
