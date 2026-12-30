/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert, List, Skeleton, Stack } from '@mantine/core';
import React, { useState, useEffect, useImperativeHandle, useMemo, useCallback } from 'react';
import { useSectionDetails } from '../../../../../hooks/useSectionDetails';
import { useSectionDataVariables } from '../../../../../hooks/useSectionDataVariables';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { useUpdateSectionMutation } from '../../../../../hooks/mutations';
import { type IUpdateSectionRequest } from '../../../../../types/requests/admin/update-section.types';
import { exportSection } from '../../../../../api/admin/section.api';
import { downloadJsonFile, generateExportFilename } from '../../../../../utils/export-import.utils';
import { validateName, getNameValidationError } from '../../../../../utils/name-validation.utils';
import { formListFieldLabel, getFormListConfigProblems, type IFormListConfigProblem } from '../../../../../utils/form-list-config-problems.utils';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { OPTION_STYLE_CONFIGS, type TOptionStyleName } from '@tpfwb/shared';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { getStyleVisual } from '../../../../../utils/style-visuals';
import { editorLanguages } from '../page-editor/editorLanguages';
import { LanguageSwitch } from '../page-editor/LanguageSwitch';
import { SettingsFrame } from '../page-editor/SettingsFrame';
import type { ISettingsProps } from '../page-editor/settings.types';
import { DeleteSectionDialog } from './DeleteSectionDialog';
import { isSectionUnsaved, sectionValues, useSectionFormStore, type ISectionFormState, type TItemTexts } from '../../../../store/sectionFormStore';
import { SectionFieldPanels } from './SectionFieldPanels';
import { usePageEditRights } from '../page-rights/PageRightsContext';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import {
    buildItemTextEntries,
    itemTextsFromAnswer,
    labelsFromItemTexts,
    validateSerializedOptionConfiguration,
} from '../../shared/field-components/option-catalog-editor.utils';
import { buildStructureItemTextEntries } from '../../shared/text-entry/structure-texts.utils';
import { StructureTextsProvider, type IStructureTextsContextValue } from '../../shared/text-entry/StructureTextInput';
import { FormListSourceProvider } from '../../shared/field-components/form-list/FormListSourceContext';
import { useLiveFormListSource } from '../../shared/field-components/form-list/useLiveFormListSource';

interface ISectionInspectorProps extends ISettingsProps {
    pageId: number;
    sectionId: number;
    /** The section was deleted for good. */
    onDeleted: () => void;
}

/** The settings of the open section (approved with D437): its head, and its fields in groups. */
export const SectionInspector = React.memo(function SectionInspector({
    ref, pageId, sectionId, languages: languagesData, language, onLanguage, onBack, onDeleted,
}: ISectionInspectorProps) {
    const queryClient = useQueryClient();
    const [deleteModalOpened, setDeleteModalOpened] = useState(false);
    // Saving needs the update right on the page; deleting a section for good also
    // admin.page.delete (the right of the route `admin_sections_destroy`).
    const { canUpdate, showsEdit } = usePageEditRights();
    const { permissionChecker } = useAuthUser();
    const canDeleteSection = canUpdate && (permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_DELETE) ?? false);
    const canExport = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_EXPORT) ?? false;
    // What the server refused when a list section was saved (nothing was stored).
    const [listProblems, setListProblems] = useState<IFormListConfigProblem[]>([]);

    const load = useSectionFormStore((state) => state.load);
    const isLoaded = useSectionFormStore((state) => state.sectionId === sectionId);
    const isUnsaved = useSectionFormStore(isSectionUnsaved);

    // Fetch section details
    const {
        data: sectionDetailsData,
        isLoading: sectionLoading,
        error: sectionError,
    } = useSectionDetails(pageId, sectionId);

    // Interpolation variable picker — fetched separately (and fresh) from the
    // section payload so a data column added by a later form submission appears
    // immediately, without re-saving the section (issue #56).
    const { data: dataVariablesData } = useSectionDataVariables(sectionId);

    // The language visitors fall back to when the editing language has no text: the CMS default the server marks (D261).
    const { defaultLanguage } = usePublicLanguages();

    // Update mutation
    const updateSectionMutation = useUpdateSectionMutation({
        showNotifications: true,
        pageId,
        onError: (error) => {
            setListProblems(getFormListConfigProblems(error));
        },
        onSuccess: () => {
            setListProblems([]);
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_FIELDS(pageId) });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SECTION_DETAILS(pageId, sectionId) });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_BY_KEYWORD_ALL });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.FRONTEND_PAGES_ALL });
        }
    });

    // Load section data into store
    useEffect(() => {
        if (!sectionDetailsData || languagesData.length === 0) return;

        const { section, fields } = sectionDetailsData;

        const contentFields = fields.filter(field => field.translatable);
        const propertyFields = fields.filter(field => !field.translatable);

        // Build content fields: only the texts that are stored. A language without a text stays empty (it inherits
        // the default language's text and shows the field's default as placeholder).
        const contentFieldsObject: Record<string, Record<number, string>> = {};
        contentFields.forEach(field => {
            contentFieldsObject[field.name] = {};
            languagesData.forEach(lang => {
                contentFieldsObject[field.name][lang.id] = '';
            });

            if (field.translations && field.translations.length > 0) {
                field.translations.forEach(translation => {
                    const language = languagesData.find(l => l.id === translation.language_id);
                    if (language) {
                        contentFieldsObject[field.name][language.id] = translation.content ?? '';
                    }
                });
            }
        });

        // Build property fields: the stored value, else the field's default. The five settings (condition,
        // data_config, css, css_mobile, debug) are properties like the others.
        const propertyFieldsObject: Record<string, string | boolean> = {};
        const itemTextsObject: TItemTexts = {};
        propertyFields.forEach(field => {
            const value = field.value ?? field.default_value ?? '';
            if (field.item_texts !== undefined) {
                itemTextsObject[field.name] = itemTextsFromAnswer(field.item_texts);
            }

            if (field.type === 'checkbox') {
                propertyFieldsObject[field.name] = value === '1' || value === 'true' || value === 'on';
            } else {
                propertyFieldsObject[field.name] = value;
            }
        });

        const newFormValues: ISectionFormState = {
            sectionName: section.name,
            properties: propertyFieldsObject,
            fields: contentFieldsObject,
            itemTexts: itemTextsObject,
        };

        // What the person typed and did not save stays, also when the draft is read again: after a refused write (C8)
        // or after a condition was set on the row.
        load(sectionId, newFormValues);
    }, [sectionDetailsData, languagesData, load, sectionId]);

    const dataVariables = useMemo(() =>
        dataVariablesData || {},
        [dataVariablesData]
    );

    const contentFields = useMemo(() =>
        sectionDetailsData?.fields?.filter(field => field.translatable) || [],
        [sectionDetailsData?.fields]
    );

    const propertyFields = useMemo(() =>
        sectionDetailsData?.fields?.filter(field => !field.translatable) || [],
        [sectionDetailsData?.fields]
    );

    const fields = sectionDetailsData?.fields || [];
    const structureTexts = useMemo<IStructureTextsContextValue>(() => {
        const savedValues: Record<string, string | null | undefined> = {};
        for (const field of sectionDetailsData?.fields ?? []) {
            if (!field.translatable) {
                savedValues[field.name] = field.value;
            }
        }
        return { language, defaultLanguage, savedValues, dataVariables };
    }, [language, defaultLanguage, sectionDetailsData?.fields, dataVariables]);
    const liveListSource = useLiveFormListSource(sectionDetailsData?.list_source);
    const fieldErrors = useMemo(() => {
        const map: Record<string, string> = {};
        for (const problem of listProblems) {
            if (map[problem.field] === undefined) {
                map[problem.field] = problem.message;
            }
        }
        return map;
    }, [listProblems]);

    // Save handler
    const handleSave = useCallback(async (): Promise<boolean> => {
        const form = useSectionFormStore.getState();
        if (!sectionDetailsData || form.sectionId !== sectionId) return false;

        const values = sectionValues(form);
        const currentSectionName = values.sectionName;
        const isRenamed = currentSectionName !== form.saved?.sectionName;

        if (isRenamed) {
            const validation = validateName(currentSectionName);
            if (!validation.isValid) {
                notifications.show({
                    title: 'Invalid Section Name',
                    message: validation.error || getNameValidationError(),
                    color: 'red'
                });
                return false;
            }
        }

        const styleName = sectionDetailsData.section.style?.name;
        const optionStyleConfig = styleName && styleName in OPTION_STYLE_CONFIGS
            ? OPTION_STYLE_CONFIGS[styleName as TOptionStyleName]
            : null;
        if (optionStyleConfig !== null) {
            const validationIssues = validateSerializedOptionConfiguration(
                String(values.properties[optionStyleConfig.catalogField] ?? ''),
                labelsFromItemTexts(values.itemTexts[optionStyleConfig.catalogField]),
                languagesData,
                defaultLanguage,
            );
            if (validationIssues.length > 0) {
                const visibleIssues = validationIssues.slice(0, 3).map((issue) => issue.message);
                const remainingCount = validationIssues.length - visibleIssues.length;
                notifications.show({
                    title: 'Invalid option configuration',
                    message: [
                        ...visibleIssues,
                        ...(remainingCount > 0 ? [`${remainingCount} more error${remainingCount === 1 ? '' : 's'}.`] : []),
                    ].join(' '),
                    color: 'red',
                });
                return false;
            }
        }

        const submitData: IUpdateSectionRequest = {
            contentFields: [],
            propertyFields: [],
        };

        if (isRenamed) {
            submitData.sectionName = currentSectionName;
        }

        contentFields.forEach(field => {
            const currentFieldValues = values.fields[field.name] || {};
            languagesData.forEach(language => {
                const currentValue = currentFieldValues[language.id] || '';
                submitData.contentFields.push({
                    fieldId: field.id,
                    languageId: language.id,
                    value: currentValue
                });
            });
        });

        propertyFields.forEach(field => {
            const currentValue = values.properties[field.name];
            submitData.propertyFields.push({
                fieldId: field.id,
                value: currentValue !== undefined ? currentValue : ''
            });
        });

        // The texts of the items of structured properties (option labels, list control labels, column headers):
        // kept beside the property, written after it is stored
        const languageIds = languagesData.map((language) => language.id);
        const itemTextEntries = propertyFields.flatMap((field) => {
            const raw = String(values.properties[field.name] ?? '');
            const texts = values.itemTexts[field.name] ?? {};
            if (field.config?.text_keys && field.config.text_keys.length > 0) {
                return buildStructureItemTextEntries(field.id, raw, field.config.text_keys, texts, languageIds, field.item_texts);
            }
            if (optionStyleConfig !== null && field.name === optionStyleConfig.catalogField) {
                return buildItemTextEntries(field.id, raw, texts, languagesData, field.item_texts);
            }
            return [];
        });
        if (itemTextEntries.length > 0) {
            submitData.itemTexts = itemTextEntries;
        }

        try {
            await updateSectionMutation.mutateAsync({
                pageId,
                sectionId,
                sectionData: submitData
            });
            useSectionFormStore.getState().markSaved(values);
            return true;
        } catch {
            // The mutation says why.
            return false;
        }
    }, [sectionId, sectionDetailsData, languagesData, defaultLanguage, pageId, updateSectionMutation, contentFields, propertyFields]);

    useImperativeHandle(ref, () => ({ save: handleSave }), [handleSave]);

    const handleExportSection = useCallback(async () => {
        if (!sectionDetailsData) return;

        try {
            const response = await exportSection(pageId, sectionId);
            const filename = generateExportFilename(`section_${sectionDetailsData.section.name}_${sectionId}`);
            downloadJsonFile(response.data.sectionsData, filename);
        } catch {
            // Error handled
        }
    }, [sectionId, sectionDetailsData, pageId]);

    if (sectionError || (!sectionLoading && !sectionDetailsData)) {
        return (
            <Alert color="red" m="md" title="The settings of this section could not be loaded">
                {sectionError?.message ?? 'The section could not be found.'}
            </Alert>
        );
    }
    if (!sectionDetailsData || !isLoaded) return <SettingsBars />;

    const { section } = sectionDetailsData;
    const StyleIcon = getStyleVisual(section.style.name, Boolean(section.style.canHaveChildren)).icon;
    const hasTexts = contentFields.length > 0 || propertyFields.some((field) => field.item_texts !== undefined);
    const menu = [
        ...(canExport ? [{ label: 'Export this section', onClick: () => void handleExportSection() }] : []),
        ...(canDeleteSection ? [{ label: 'Delete this section for good', onClick: () => setDeleteModalOpened(true), isDanger: true }] : []),
    ];

    return (
        <>
            <SettingsFrame
                icon={<StyleIcon size={16} />}
                name={section.name}
                kind={`${section.style.name} #${section.id}`}
                isUnsaved={isUnsaved}
                isSaving={updateSectionMutation.isPending}
                canEdit={showsEdit}
                onSave={() => void handleSave()}
                onBack={onBack}
                menu={menu}
                language={hasTexts && languagesData.length > 1 && (
                    <LanguageSwitch languages={editorLanguages(languagesData)} value={language.id} onChange={onLanguage} />
                )}
            >
                {(query) => (
                    <>
                        {listProblems.length > 0 && (
                            <Alert color="red" variant="light" title="This list was not saved" role="alert" m="md">
                                <List size="sm" spacing={4}>
                                    {listProblems.map((problem, index) => (
                                        <List.Item key={`${problem.field}-${index}`}>
                                            <b>{formListFieldLabel(problem.field)}:</b> {problem.message}
                                        </List.Item>
                                    ))}
                                </List>
                            </Alert>
                        )}
                        {/* An entry list's editors pick its columns by name from `list_source` (live when Data table is
                            changed but not yet saved). */}
                        <StructureTextsProvider value={structureTexts}>
                            <FormListSourceProvider source={liveListSource}>
                                <SectionFieldPanels
                                    section={section}
                                    dataTable={sectionDetailsData.data_table}
                                    fields={fields}
                                    query={query}
                                    language={language}
                                    languages={languagesData}
                                    defaultLanguage={defaultLanguage}
                                    dataVariables={dataVariables}
                                    fieldErrors={fieldErrors}
                                />
                            </FormListSourceProvider>
                        </StructureTextsProvider>
                    </>
                )}
            </SettingsFrame>
            <DeleteSectionDialog
                opened={deleteModalOpened}
                onClose={() => setDeleteModalOpened(false)}
                section={section}
                pageId={pageId}
                onDeleted={onDeleted}
            />
        </>
    );
});

/** The shape of the settings while they load. */
export function SettingsBars() {
    return (
        <Stack gap="lg" p="md" aria-busy="true" aria-label="Loading the settings">
            {[70, 100, 100, 85].map((width, index) => <Skeleton key={index} height={index === 0 ? 24 : 36} width={`${width}%`} />)}
        </Stack>
    );
}
