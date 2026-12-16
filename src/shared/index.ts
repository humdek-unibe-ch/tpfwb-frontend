/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Bridge re-exports from `@tpfwb/shared`.
 *
 * Use this path (`@/shared`) for any type / constant / helper that's
 * shared with the mobile app. Over time the in-tree counterparts in
 * `src/types/*` and `src/api/*` will be deleted in favour of these.
 *
 * This is a mechanical PR with no behaviour change: existing imports
 * keep working until they're migrated.
 *
 * Migration order (lowest risk first):
 *   1. API endpoint constants -> `@tpfwb/shared` ENDPOINTS.
 *   2. {{field}} interpolator (PageDb mirror) -> shared `replaceCalcedValues`.
 *   3. Mantine semantic types (`TMantineSize`, ...) -> shared types.
 *   4. Per-style interfaces (~70 files) -> shared `IFooStyle`.
 *   5. Style registry helpers -> shared registry APIs.
 */

export * from '@tpfwb/shared';
export {
    isKnownStyleName,
    getRegistryEntry,
} from '@tpfwb/shared/registry';
export {
    sharedTailwindExtend,
    sharedTailwindPreset,
} from '@tpfwb/shared/tailwind';
