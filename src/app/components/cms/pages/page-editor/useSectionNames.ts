/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useMemo } from 'react';
import { useDataTables } from '../../../../../hooks/useData';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { useLookupsByType } from '../../../../../hooks/useLookups';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import type { IPageSectionWithFields } from '../../../../../types/common/pages.type';
import type { ISectionNames } from './section-words';

function loadsData(sections: IPageSectionWithFields[]): boolean {
    return sections.some((section) => Boolean(section.data_config) || loadsData(section.children ?? []));
}

/** The names the signs of the tree need: languages, platforms and, when a section loads data and one may read them, tables. */
export function useSectionNames(sections: IPageSectionWithFields[] | undefined): ISectionNames {
    const { languages } = usePublicLanguages();
    const platforms = useLookupsByType('pageAccessTypes');
    const { permissionChecker } = useAuthUser();
    const mayReadTables = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_DATA_READ) ?? false;
    const { data: tables } = useDataTables(false, mayReadTables && loadsData(sections ?? []));

    return useMemo(() => ({
        languages: Object.fromEntries(languages.map((language) => [String(language.id), language.language])),
        platforms: Object.fromEntries(platforms.map((platform) => [platform.lookupCode, platform.lookupValue])),
        // A source names its table by id or by name.
        tables: Object.fromEntries((tables?.dataTables ?? []).flatMap((table) => {
            const words = table.displayName || table.name;
            return [[String(table.id), words], [table.name, words]];
        })),
    }), [languages, platforms, tables]);
}
