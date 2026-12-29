/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo } from 'react';
import type { IPageVersion } from '../../../../../types/responses/admin/page-version.types';
import { VersionComparisonViewer } from '../../page-versions';

/** The id the comparison gives the current draft. */
const DRAFT_ID = -1;

interface IComparePublishedDialogProps {
    pageId: number;
    versions: IPageVersion[];
    publishedId: number;
    onClose: () => void;
}

/** What would change for visitors: the draft beside the published version. */
export function ComparePublishedDialog({ pageId, versions, publishedId, onClose }: IComparePublishedDialogProps) {
    const withDraft = useMemo<IPageVersion[]>(() => [
        {
            id: DRAFT_ID, id_pages: pageId, version_number: 0, version_name: 'Current Draft',
            created_by: null, created_at: '', published_at: null, metadata: null,
        },
        ...versions,
    ], [pageId, versions]);
    return (
        <VersionComparisonViewer
            opened
            onClose={onClose}
            pageId={pageId}
            versions={withDraft}
            initialVersion1Id={DRAFT_ID}
            initialVersion2Id={publishedId}
        />
    );
}
