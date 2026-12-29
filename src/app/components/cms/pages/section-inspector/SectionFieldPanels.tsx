/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Box, Stack, Text } from '@mantine/core';
import { OPTION_STYLE_CONFIGS, type TOptionStyleName } from '@tpfwb/shared';

import { SettingsGroup } from '../page-editor/SettingsGroup';
import { ReadOnlyFieldset, usePageEditRights } from '../page-rights/PageRightsContext';
import { matchesFieldQuery, countMatchingFields, type ISearchableField } from '../../shared/inspector-search';
import { FieldLabelWithTooltip } from '../../ui/field-label-with-tooltip/FieldLabelWithTooltip';
import { INSPECTOR_TYPES } from '../../../../../store/inspectorStore';
import {
    SectionContentField,
    SectionLoopTableEditor,
    SectionOptionCatalogEditor,
} from './section-field-connectors';
import {
    SectionGlobalFields,
    SectionProperties,
    SectionWebProperties,
    SectionMobileProperties,
    CrossPlatformFieldWarning,
    SectionInformation,
} from './section-field-groups';
import { classifySectionField, isPlatformCardVisible, isSectionSetting } from './section-field-classify';
import { isListFieldShown, orderDataViewFields } from './list-field-visibility';
import { getStylePlatformByName } from '../../../../../utils/style-platform.utils';
import type { ISectionDataTableInfo, ISectionDetails, ISectionField } from '../../../../../types/responses/admin/admin.types';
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
    section: ISectionDetails;
    /** The data table of a form section. */
    dataTable?: ISectionDataTableInfo;
    fields: ISectionField[];
    /** What is typed in "Search fields"; empty = all fields. */
    query: string;
    /** The editing language: one language switch drives every text input of the section. */
    language: ILanguage;
    languages: ILanguage[];
    /** The language visitors fall back to when the editing language has no text. */
    defaultLanguage: ILanguage | null;
    dataVariables: Record<string, string>;
    /** Server field → message from a refused list save (shown next to that field). */
    fieldErrors?: Record<string, string>;
}

const INFORMATION_META: ISearchableField = {
    id: 'information',
    label: 'Section name',
    name: 'ID',
    keywords: ['Information', 'Style', 'Can have children', 'Data table', 'Platform'],
};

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

/** The fields of a section in groups that fold; while one searches only what fits is shown. */
export function SectionFieldPanels({
    section,
    dataTable,
    fields,
    query,
    language,
    languages,
    defaultLanguage,
    dataVariables,
    fieldErrors,
}: ISectionFieldPanelsProps) {
    const sectionId = section.id;
    const styleName = section.style.name;
    const isSearching = query.trim() !== '';
    // condition and data_config are now edited inline, not in the inspector.
    type TInspectorGlobalField = keyof typeof GLOBAL_FIELD_META;
    const globalFieldTypes: TInspectorGlobalField[] = ['css', 'css_mobile', 'debug', 'track_clicks'];

    const stylePlatform = getStylePlatformByName(styleName);

    const optionStyleConfig = styleName in OPTION_STYLE_CONFIGS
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

    const loopSearchable: ISearchableField | null = loopFieldMeta
        ? { ...sectionFieldToSearchable(loopFieldMeta), keywords: ['Items'] }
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
        ...(loopSearchable ? [loopSearchable] : []),
        INFORMATION_META,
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
    const group = { inspectorType: INSPECTOR_TYPES.SECTION, isSearching };

    // Without the update right on the page every field is shown read-only.
    const readOnly = !usePageEditRights().canUpdate;

    if (isSearching && matchCount === 0) return <Text size="sm" c="dimmed" m="md" role="status">No field found</Text>;

    return (
        <>
            {/* Cross-platform validation: warn on drifted off-platform values. */}
            {!isSearching && <CrossPlatformFieldWarning fields={fields} stylePlatform={stylePlatform} />}

            {loopSearchable && matchesFieldQuery(loopSearchable, query) ? (
                <SettingsGroup
                    {...group}
                    name="loop-items"
                    title="Items"
                    isOpenAtFirst
                    action={(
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
                            key={`${sectionId}-loop`}
                            savedCatalog={loopFieldMeta?.value}
                            language={language}
                            defaultLanguage={defaultLanguage}
                        />
                    </ReadOnlyFieldset>
                </SettingsGroup>
            ) : null}

            {showOptionEditor && optionStyleConfig ? (
                <SettingsGroup
                    {...group}
                    name="options"
                    title="Options"
                    isOpenAtFirst
                    action={optionHelpTooltip ? (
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
                        <SectionOptionCatalogEditor
                            key={`${sectionId}-${optionStyleConfig.catalogField}`}
                            catalogField={optionStyleConfig.catalogField}
                            savedCatalog={catalogFieldMeta?.value}
                            language={language}
                            defaultLanguage={defaultLanguage}
                            languages={languages}
                            dataVariables={dataVariables}
                        />
                    </ReadOnlyFieldset>
                </SettingsGroup>
            ) : null}

            {/* Content fields: translatable, one text per language */}
            {contentFields.length > 0 && (
                <SettingsGroup
                    {...group}
                    name="content"
                    title="Content"
                    isOpenAtFirst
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
                                        <SectionContentField
                                            field={field}
                                            language={language}
                                            defaultLanguage={defaultLanguage}
                                            className={styles.fullWidthLabel}
                                            dataVariables={dataVariables}
                                        />
                                    </Box>
                                );
                            })}
                    </Stack>
                    </ReadOnlyFieldset>
                </SettingsGroup>
            )}

            {/* Properties: not translatable, unprefixed config + portable semantic fields */}
            {propertyFields.length > 0 && (
                <SettingsGroup
                    {...group}
                    name="properties"
                    title="Properties"
                    isOpenAtFirst
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    <SectionProperties
                        fields={styleName === 'data-view' ? orderDataViewFields(filteredFields) : filteredFields}
                        dataVariables={dataVariables}
                        sectionId={sectionId}
                        styleName={styleName}
                        fieldErrors={fieldErrors}
                    />
                    </ReadOnlyFieldset>
                </SettingsGroup>
            )}

            {/* Global fields: shared across all sections — css, css_mobile, debug */}
            {filteredGlobalFieldTypes.length > 0 && (
                <SettingsGroup
                    {...group}
                    name="global-fields"
                    title="Global fields"
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    <SectionGlobalFields
                        globalFieldTypes={filteredGlobalFieldTypes as GlobalFieldType[]}
                        dataVariables={dataVariables}
                    />
                    </ReadOnlyFieldset>
                </SettingsGroup>
            )}

            {/* Web Properties: web_* fields — only on web / both styles */}
            {showWebCard && (
                <SettingsGroup
                    {...group}
                    name="web-properties"
                    title="Web properties"
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    <SectionWebProperties
                        fields={filteredFields}
                        dataVariables={dataVariables}
                    />
                    </ReadOnlyFieldset>
                </SettingsGroup>
            )}

            {/* Mobile Properties: mobile_* fields — only on mobile / both styles */}
            {showMobileCard && (
                <SettingsGroup
                    {...group}
                    name="mobile-properties"
                    title="Mobile properties"
                >
                    <ReadOnlyFieldset readOnly={readOnly}>
                    <SectionMobileProperties
                        fields={filteredFields}
                        dataVariables={dataVariables}
                    />
                    </ReadOnlyFieldset>
                </SettingsGroup>
            )}

            {matchesFieldQuery(INFORMATION_META, query) && (
                <SettingsGroup {...group} name="information" title="Information">
                    <SectionInformation section={section} dataTable={dataTable} readOnly={readOnly} />
                </SettingsGroup>
            )}
        </>
    );
}
