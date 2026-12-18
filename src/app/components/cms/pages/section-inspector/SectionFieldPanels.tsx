/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import {
    Box,
    Stack,
} from '@mantine/core';
import { OPTION_STYLE_CONFIGS, type TOptionStyleName } from '@tpfwb/shared';

import { CollapsibleSection } from '../../shared/collapsible-section/CollapsibleSection';
import { ReadOnlyFieldset, usePageEditRights } from '../page-rights/PageRightsContext';
import {
    InspectorFieldSearch,
    useInspectorFieldFilter,
    matchesFieldQuery,
    countMatchingFields,
    type ISearchableField,
} from '../../shared/inspector-search';
import { FieldLabelWithTooltip } from '../../ui/field-label-with-tooltip/FieldLabelWithTooltip';
import { INSPECTOR_TYPES } from '../../../../../store/inspectorStore';
import {
    SectionContentField,
    SectionLanguageSwitch,
    SectionLoopTableEditor,
    SectionOptionCatalogEditor,
} from './section-field-connectors';
import {
    SectionGlobalFields,
    SectionProperties,
    SectionWebProperties,
    SectionMobileProperties,
    CrossPlatformFieldWarning,
} from './section-field-groups';
import { classifySectionField, isPlatformCardVisible, isSectionSetting } from './section-field-classify';
import { isListFieldShown, orderDataViewFields } from './list-field-visibility';
import { getStylePlatformByName } from '../../../../../utils/style-platform.utils';
import { type ISectionField, type ISectionDataTableInfo } from '../../../../../types/responses/admin/admin.types';
import { extractFieldHelpExample } from '../../../../../utils/field-help.utils';
import type { GlobalFieldType } from '../../shared';
import { useSectionFormStore } from '../../../../store/sectionFormStore';
import styles from './SectionInspector.module.css';

interface ILanguage {
    id: number;
    language: string;
    locale?: string;
}

interface ISectionFieldPanelsProps {
    sectionId: number | null;
    /** All fields for the section as returned by the API. */
    fields: ISectionField[];
    /** Style name — drives the platform-aware Web / Mobile card visibility. */
    styleName?: string;
    ownedDataTable?: ISectionDataTableInfo;

    languagesData: ILanguage[];
    /** The language visitors fall back to when the editing language has no text. */
    defaultLanguage: ILanguage | null;
    /** The editing language (its id as text): one language switch drives every text input of the section. */
    activeLanguageTab: string;
    onLanguageTabChange: (value: string) => void;
    dataVariables: Record<string, string>;
    hasMultipleLanguages: boolean;
    /** Server field → message from a refused list save (shown next to that field). */
    fieldErrors?: Record<string, string>;
}

function sectionFieldToSearchable(field: ISectionField): ISearchableField {
    return {
        id: `section-field-${field.id}`,
        label: field.title,
        name: field.name,
        help: field.help,
    };
}

const GLOBAL_FIELD_META: Record<'css' | 'css_mobile' | 'debug' | 'track_clicks', ISearchableField> = {
    css: { id: 'global-css', label: 'CSS', name: 'css', keywords: ['Global Fields'] },
    css_mobile: {
        id: 'global-css-mobile',
        label: 'CSS (mobile)',
        name: 'css_mobile',
        keywords: ['Global Fields'],
    },
    debug: {
        id: 'global-debug',
        label: 'Debug',
        name: 'debug',
        keywords: ['Global Fields'],
    },
    track_clicks: {
        id: 'global-track-clicks',
        label: 'Record clicks (activity tracking)',
        name: 'track_clicks',
        keywords: ['Global Fields', 'activity', 'clicks'],
        help: 'Clicks on this section are recorded when participant activity is on and clicks are selected.',
    },
};

export function SectionFieldPanels({
    sectionId,
    fields,
    styleName,
    ownedDataTable,
    languagesData,
    defaultLanguage,
    activeLanguageTab,
    onLanguageTabChange,
    dataVariables,
    hasMultipleLanguages,
    fieldErrors,
}: ISectionFieldPanelsProps) {
    const activeLanguage = languagesData.find((language) => String(language.id) === activeLanguageTab)
        ?? languagesData[0]
        ?? null;
    // condition and data_config are now edited inline, not in the inspector.
    type TInspectorGlobalField = keyof typeof GLOBAL_FIELD_META;
    const globalFieldTypes: TInspectorGlobalField[] = ['css', 'css_mobile', 'debug', 'track_clicks'];
    const fieldFilter = useInspectorFieldFilter({ resetKey: sectionId });
    const query = fieldFilter.query;

    const stylePlatform = getStylePlatformByName(styleName ?? '');

    const optionStyleConfig = styleName && styleName in OPTION_STYLE_CONFIGS
        ? OPTION_STYLE_CONFIGS[styleName as TOptionStyleName]
        : null;
    const hasOptionEditorFields = optionStyleConfig !== null
        && fields.some((field) => field.name === optionStyleConfig.catalogField);
    const combinedOptionFieldNames = new Set<string>(
        hasOptionEditorFields
            ? [optionStyleConfig.catalogField]
            : [],
    );
    const hasLoopEditor = styleName === 'loop' && fields.some((field) => field.name === 'loop');
    const combinedLoopNames = new Set<string>(hasLoopEditor ? ['loop'] : []);
    const loopFieldMeta = hasLoopEditor ? fields.find((field) => field.name === 'loop') : undefined;

    const catalogFieldMeta = hasOptionEditorFields
        ? fields.find((field) => field.name === optionStyleConfig.catalogField)
        : undefined;
    const optionHelpTooltip = [catalogFieldMeta?.help]
        .filter((text): text is string => Boolean(text && text.trim()))
        .join('\n\n');
    const optionHelpExample = extractFieldHelpExample(
        catalogFieldMeta?.type ?? 'json',
        catalogFieldMeta?.default_value,
        optionHelpTooltip,
    );

    const optionSearchable: ISearchableField | null = hasOptionEditorFields
        ? {
            id: 'options-editor',
            label: 'Options',
            name: optionStyleConfig.catalogField,
            help: optionHelpTooltip,
            keywords: ['labels', 'Options'],
        }
        : null;

    const viewMode = String(useSectionFormStore((state) => state.properties.view_mode ?? 'list'));
    const allowExportRaw = useSectionFormStore((state) => state.properties.allow_export);
    const allowExport = allowExportRaw === true
        || allowExportRaw === '1'
        || allowExportRaw === 'true';

    // The five settings have their own area (Global Fields); the option catalogue and the loop table their own editors
    const panelFields = fields.filter(
        (field) =>
            !isSectionSetting(field.name) &&
            !combinedOptionFieldNames.has(field.name) &&
            !combinedLoopNames.has(field.name) &&
            isListFieldShown(styleName, field.name, { viewMode, allowExport }),
    );

    const searchableCatalog: ISearchableField[] = [
        ...panelFields.map(sectionFieldToSearchable),
        ...globalFieldTypes.map((type) => GLOBAL_FIELD_META[type]),
        ...(optionSearchable ? [optionSearchable] : []),
    ];

    const matchCount = countMatchingFields(searchableCatalog, query);

    const fieldMatches = (field: ISectionField) =>
        matchesFieldQuery(sectionFieldToSearchable(field), query);

    const filteredFields = query.trim()
        ? panelFields.filter(fieldMatches)
        : panelFields;
    const filteredGlobalFieldTypes = query.trim()
        ? globalFieldTypes.filter((type) =>
            matchesFieldQuery(GLOBAL_FIELD_META[type], query),
        )
        : globalFieldTypes;

    const inBucket = (bucket: ReturnType<typeof classifySectionField>) =>
        filteredFields.filter((f) => classifySectionField(f) === bucket);

    const contentFields = inBucket('content');
    const propertyFields = styleName === 'data-view'
        ? orderDataViewFields(inBucket('property'))
        : inBucket('property');
    const webFields = inBucket('web');
    const mobileFields = inBucket('mobile');

    const showWebCard = webFields.length > 0 && isPlatformCardVisible('web', stylePlatform);
    const showMobileCard = mobileFields.length > 0 && isPlatformCardVisible('mobile', stylePlatform);
    const showOptionEditor = Boolean(
        optionSearchable && matchesFieldQuery(optionSearchable, query),
    );
    const searchForceExpand = fieldFilter.isActive;

    // Without the update right on the page every field is shown read-only.
    const readOnly = !usePageEditRights().canUpdate;

    return (
        <Stack gap="md">
            <InspectorFieldSearch
                query={fieldFilter.query}
                onQueryChange={fieldFilter.setQuery}
                onClear={fieldFilter.clear}
                onInputKeyDown={fieldFilter.handleInputKeyDown}
                inputRef={fieldFilter.inputRef}
                matchCount={matchCount}
                totalCount={searchableCatalog.length}
            />

            {/* Cross-platform validation: warn on drifted off-platform values. */}
            <CrossPlatformFieldWarning fields={fields} stylePlatform={stylePlatform} />

            {/* The one language switch: it drives every text input of the section */}
            {hasMultipleLanguages && activeLanguage && (contentFields.length > 0 || showOptionEditor || hasLoopEditor) ? (
                <SectionLanguageSwitch
                    languages={languagesData}
                    activeLanguageId={String(activeLanguage.id)}
                    onActiveLanguageChange={onLanguageTabChange}
                />
            ) : null}

            {hasLoopEditor && activeLanguage ? (
                <CollapsibleSection
                    title="Items"
                    inspectorType={INSPECTOR_TYPES.SECTION}
                    sectionName="loop-items"
                    defaultExpanded={true}
                    forceExpanded={searchForceExpand}
                    headerAction={(
                        <FieldLabelWithTooltip
                            label="Items"
                            helpTitle="Items"
                            tooltip={loopFieldMeta?.help?.trim()
                                || 'The items this section repeats. Use a column in the sections inside as {{column}}.'}
                            iconOnly
                        />
                    )}
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                        <SectionLoopTableEditor
                            key={`${sectionId ?? 'new'}-loop`}
                            savedCatalog={loopFieldMeta?.value}
                            language={activeLanguage}
                            defaultLanguage={defaultLanguage}
                        />
                    </ReadOnlyFieldset>
                </CollapsibleSection>
            ) : null}

            {showOptionEditor && optionStyleConfig ? (
                <CollapsibleSection
                    title="Options"
                    inspectorType={INSPECTOR_TYPES.SECTION}
                    sectionName="options"
                    defaultExpanded={true}
                    forceExpanded={searchForceExpand}
                    headerAction={optionHelpTooltip ? (
                        <FieldLabelWithTooltip
                            label="Options"
                            helpTitle="Options"
                            tooltip={optionHelpTooltip}
                            example={optionHelpExample?.code}
                            exampleLanguage={optionHelpExample?.language}
                            iconOnly
                        />
                    ) : null}
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    {activeLanguage ? (
                        <SectionOptionCatalogEditor
                            key={`${sectionId ?? 'new'}-${optionStyleConfig.catalogField}`}
                            catalogField={optionStyleConfig.catalogField}
                            savedCatalog={catalogFieldMeta?.value}
                            language={activeLanguage}
                            defaultLanguage={defaultLanguage}
                            languages={languagesData}
                            dataVariables={dataVariables}
                        />
                    ) : null}
                    </ReadOnlyFieldset>
                </CollapsibleSection>
            ) : null}

            {/* Content fields: translatable, one text per language */}
            {contentFields.length > 0 && (
                <CollapsibleSection
                    title="Content"
                    inspectorType={INSPECTOR_TYPES.SECTION}
                    sectionName="content"
                    defaultExpanded={true}
                    forceExpanded={searchForceExpand}
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    <Stack gap="md">
                        {panelFields
                            .filter((field) => classifySectionField(field) === 'content')
                            .map((field) => {
                                const visible = fieldMatches(field);
                                return (
                                    <Box
                                        key={field.id}
                                        style={visible ? undefined : { display: 'none' }}
                                        aria-hidden={!visible}
                                    >
                                        {activeLanguage ? (
                                            <SectionContentField
                                                field={field}
                                                language={activeLanguage}
                                                defaultLanguage={defaultLanguage}
                                                className={styles.fullWidthLabel}
                                                dataVariables={dataVariables}
                                            />
                                        ) : null}
                                    </Box>
                                );
                            })}
                    </Stack>
                    </ReadOnlyFieldset>
                </CollapsibleSection>
            )}

            {/* Global fields: shared across all sections — css, css_mobile, debug */}
            {filteredGlobalFieldTypes.length > 0 && (
                <CollapsibleSection
                    title="Global Fields"
                    inspectorType={INSPECTOR_TYPES.SECTION}
                    sectionName="global-fields"
                    defaultExpanded={false}
                    forceExpanded={searchForceExpand}
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    <SectionGlobalFields
                        globalFieldTypes={filteredGlobalFieldTypes as GlobalFieldType[]}
                        dataVariables={dataVariables}
                    />
                    </ReadOnlyFieldset>
                </CollapsibleSection>
            )}

            {/* Properties: not translatable, unprefixed config + portable semantic fields */}
            {propertyFields.length > 0 && (
                <CollapsibleSection
                    title="Properties"
                    inspectorType={INSPECTOR_TYPES.SECTION}
                    sectionName="properties"
                    defaultExpanded={true}
                    forceExpanded={searchForceExpand}
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    <SectionProperties
                        fields={styleName === 'data-view' ? orderDataViewFields(filteredFields) : filteredFields}
                        dataVariables={dataVariables}
                        sectionId={sectionId}
                        styleName={styleName}
                        ownedDataTable={ownedDataTable}
                        fieldErrors={fieldErrors}
                    />
                    </ReadOnlyFieldset>
                </CollapsibleSection>
            )}

            {/* Web Properties: web_* fields — only on web / both styles */}
            {showWebCard && (
                <CollapsibleSection
                    title="Web Properties"
                    inspectorType={INSPECTOR_TYPES.SECTION}
                    sectionName="web-properties"
                    defaultExpanded={false}
                    forceExpanded={searchForceExpand}
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    <SectionWebProperties
                        fields={filteredFields}
                        dataVariables={dataVariables}
                    />
                    </ReadOnlyFieldset>
                </CollapsibleSection>
            )}

            {/* Mobile Properties: mobile_* fields — only on mobile / both styles */}
            {showMobileCard && (
                <CollapsibleSection
                    title="Mobile Properties"
                    inspectorType={INSPECTOR_TYPES.SECTION}
                    sectionName="mobile-properties"
                    defaultExpanded={false}
                    forceExpanded={searchForceExpand}
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    <SectionMobileProperties
                        fields={filteredFields}
                        dataVariables={dataVariables}
                    />
                    </ReadOnlyFieldset>
                </CollapsibleSection>
            )}
        </Stack>
    );
}
