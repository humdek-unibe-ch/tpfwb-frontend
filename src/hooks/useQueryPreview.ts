/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useQuery } from '@tanstack/react-query';
import type { IQueryPreviewRequest, IQueryPreviewData } from '@tpfwb/shared';
import { AdminDataApi } from '../api/admin/data.api';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';

export type { IQueryPreviewRequest };

export type IQueryPreviewResponse = IQueryPreviewData;

export function useQueryPreview(
    payload: IQueryPreviewRequest | null,
    enabled: boolean,
) {
    return useQuery({
        queryKey: [...REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_DATA_QUERY_PREVIEW, payload],
        queryFn: () => AdminDataApi.previewQuery(payload as IQueryPreviewRequest),
        enabled: enabled && payload !== null,
        ...REACT_QUERY_CONFIG.CACHE_TIERS.REAL_TIME,
    });
}
