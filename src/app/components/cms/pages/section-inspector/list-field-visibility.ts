/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Which data-view / entry-form-list fields the section inspector shows for the
 * chosen mode. Hiding a field never clears its stored value — the editor only
 * stops rendering the control.
 */

/** Preferred order of data-view property fields in the inspector (D308). */
export const DATA_VIEW_FIELD_ORDER: readonly string[] = [
    'view_mode',
    'data_table',
    'load_record_from',
    'list_columns',
    'list_fixed_filter',
    'own_entries_only',
    'label_not_found',
] as const;

/** Fields that belong to list mode only (`data-view` / `entry-form-list`). */
const RECORD_MODE_HIDDEN: ReadonlySet<string> = new Set([
    'list_layout',
    'list_row_css',
    'page_size',
    'list_sort',
    'list_controls',
    'detail_url',
    'list_key',
    'label_empty',
    'label_search',
    'allow_export',
    'label_export',
    'show_language_preview',
    'text_length',
]);

/** Fields that belong to one-record mode only. */
const LIST_MODE_HIDDEN: ReadonlySet<string> = new Set([
    'load_record_from',
    'label_not_found',
]);

const LIST_STYLES: ReadonlySet<string> = new Set(['data-view', 'entry-form-list']);

/**
 * Whether a style field should appear in the section inspector for the current
 * view mode and export switch. Other styles always show every field.
 */
export function isListFieldShown(
    styleName: string | undefined,
    fieldName: string,
    values: { viewMode: string; allowExport: boolean },
): boolean {
    if (!styleName || !LIST_STYLES.has(styleName)) {
        return true;
    }

    if (fieldName === 'label_export' && !values.allowExport) {
        return false;
    }

    if (values.viewMode === 'record') {
        return !RECORD_MODE_HIDDEN.has(fieldName);
    }

    // Default and `list`: hide one-record-only fields.
    return !LIST_MODE_HIDDEN.has(fieldName);
}

/**
 * Order property fields for a data-view: known names first (DATA_VIEW_FIELD_ORDER),
 * then any remaining fields in their original order.
 */
export function orderDataViewFields<T extends { name: string }>(fields: readonly T[]): T[] {
    const rank = new Map(DATA_VIEW_FIELD_ORDER.map((name, index) => [name, index]));
    return [...fields].sort((a, b) => {
        const aRank = rank.get(a.name);
        const bRank = rank.get(b.name);
        if (aRank === undefined && bRank === undefined) return 0;
        if (aRank === undefined) return 1;
        if (bRank === undefined) return -1;
        return aRank - bRank;
    });
}
