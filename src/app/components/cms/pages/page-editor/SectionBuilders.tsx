/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useQueryClient } from '@tanstack/react-query';
import { AdminSectionApi } from '../../../../../api/admin/section.api';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { useUpdateSectionMutation } from '../../../../../hooks/mutations';
import type { IPageSectionWithFields } from '../../../../../types/common/pages.type';
import { ConditionBuilderModal } from '../../shared/condition-builder-modal/ConditionBuilderModal';
import { DataConfigModal, type IDataSource } from '../../shared/data-config-modal/DataConfigModal';

interface ISectionBuildersProps {
    pageId: number;
    kind: 'condition' | 'data';
    section: IPageSectionWithFields;
    onClose: () => void;
}

/** The builder of a section's condition or data source, opened from its row; it saves that one setting at once. */
export function SectionBuilders({ pageId, kind, section, onClose }: ISectionBuildersProps) {
    const queryClient = useQueryClient();
    const queryKey = REACT_QUERY_CONFIG.QUERY_KEYS.SECTION_DETAILS(pageId, section.id);
    const updateSection = useUpdateSectionMutation({
        pageId,
        showNotifications: true,
        // The open settings hold the setting too and save it with the rest.
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey });
        },
    });

    /** A save names a field by its id; the ids come with the section's details. A refusal is told by the builder. */
    const save = async (name: 'condition' | 'data_config', value: string | null) => {
        const details = await queryClient.fetchQuery({
            queryKey,
            queryFn: () => AdminSectionApi.getSectionDetails(pageId, section.id),
            staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.DEFAULT.staleTime,
        });
        const field = details.fields.find((candidate) => candidate.name === name);
        if (!field) throw new Error(`The setting "${name}" is not available for this section`);
        await updateSection.mutateAsync({
            pageId,
            sectionId: section.id,
            sectionData: { contentFields: [], propertyFields: [{ fieldId: field.id, value }] },
        });
    };

    if (kind === 'condition') {
        return (
            <ConditionBuilderModal
                opened
                onClose={onClose}
                onSave={(jsonLogic) => save('condition', jsonLogic)}
                initialValue={section.condition ?? ''}
                title={`Condition of ${section.section_name}`}
            />
        );
    }
    return (
        <DataConfigModal
            opened
            onClose={onClose}
            onSave={(sources: IDataSource[]) => save('data_config', sources.length > 0 ? JSON.stringify(sources) : null)}
            initialValue={section.data_config ? String(section.data_config) : ''}
            title={`Data source of ${section.section_name}`}
        />
    );
}
