/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

import { useQuery } from '@tanstack/react-query';
import { AdminSectionApi, exportSection } from '../api/admin/section.api';
import {
  buildOptionLabelMapsFromExport,
  isNumericDataTableName,
  type TOptionLabelMaps,
} from '../app/components/cms/data/tables/data-table-option-labels.utils';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import { PERMISSIONS } from '../types/auth/jwt-payload.types';
import type { ILanguage } from '../types/responses/admin/languages.types';
import { DATA_QUERY_KEYS } from './useData';
import { useAuthUser } from './useUserData';

/**
 * The labels of the option codes of a form's table, read from the export of the section that owns it. That route needs
 * `admin.page.export`: without it nothing is asked and the cells show the stored codes.
 */
export function useDataTableOptionLabelMaps(
  tableName: string,
  languageId: number,
  languages: ILanguage[],
) {
  const { permissionChecker } = useAuthUser();
  const canExport = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_EXPORT) ?? false;
  const enabled = canExport && isNumericDataTableName(tableName) && languages.length > 0;

  return useQuery<TOptionLabelMaps>({
    queryKey: [...DATA_QUERY_KEYS.all, 'option-label-maps', tableName, languageId],
    queryFn: async () => {
      const ownerSectionId = parseInt(tableName, 10);
      const pages = await AdminSectionApi.getSectionPages([ownerSectionId]);
      if (pages.length === 0) {
        return {};
      }

      const exported = await exportSection(pages[0].id, ownerSectionId);
      return buildOptionLabelMapsFromExport(
        exported.data.sectionsData.sections,
        languageId,
        languages,
      );
    },
    enabled,
    staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
    gcTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.gcTime,
  });
}
