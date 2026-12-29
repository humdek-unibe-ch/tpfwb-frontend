/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo } from 'react';
import { usePublishVersionMutation } from '../../../../../hooks/mutations/usePageVersionMutations';
import { useSectionPages } from '../../../../../hooks/useSectionUtility';
import { useUnpublishedChanges } from '../../../../../hooks/useUnpublishedChanges';
import { PublishVersionModal } from '../../page-versions';
import type { IEditorSection } from './editor.types';
import { rowsOf } from './editor-tree';

interface IPublishDialogProps {
    pageId: number;
    sections: IEditorSection[];
    onClose: () => void;
}

/** Publishes the page, and says before that which images have no description and which other pages must follow. */
export function PublishDialog({ pageId, sections, onClose }: IPublishDialogProps) {
    const publish = usePublishVersionMutation();
    const { data: changes } = useUnpublishedChanges(pageId);
    const references = useMemo(
        () => rowsOf(sections, new Set()).filter((row) => row.section.style === 'ref-container').map((row) => row.section.id),
        [sections],
    );
    const { data: pages, isLoading } = useSectionPages(references, references.length > 0);

    return (
        <PublishVersionModal
            opened
            onClose={onClose}
            onPublish={(data) => publish.mutate({ pageId, data }, { onSuccess: onClose })}
            isLoading={publish.isPending}
            affectedPublishedPages={(pages ?? []).filter((page) => page.id !== pageId && page.isPublished)}
            isCheckingAffectedPages={references.length > 0 && isLoading}
            missingAlt={changes?.missing_alt ?? []}
        />
    );
}
