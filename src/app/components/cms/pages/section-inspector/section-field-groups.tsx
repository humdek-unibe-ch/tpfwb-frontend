/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import React from 'react';
import { Alert, Anchor, Badge, Group, Stack, Text, TextInput, Tooltip } from '@mantine/core';
import { IconAlertTriangle, IconExternalLink, IconLock } from '@tabler/icons-react';
import { type TStylePlatform } from '@tpfwb/shared/registry';
import { GlobalFieldRenderer, type GlobalFieldType } from '../../shared';
import { useSectionFormStore } from '../../../../store/sectionFormStore';
import { SectionPropertyField } from './section-field-connectors';
import { classifySectionField, offPlatformFieldsWithValues } from './section-field-classify';
import { getStylePlatformByName, PLATFORM_BADGE } from '../../../../../utils/style-platform.utils';
import { type ISectionField, type ISectionDetails, type ISectionDataTableInfo } from '../../../../../types/responses/admin/admin.types';
import styles from './SectionInspector.module.css';

interface ISectionGlobalFieldsProps {
    globalFieldTypes: GlobalFieldType[];
    dataVariables?: Record<string, string>;
}

interface ISectionSettingProps {
    fieldType: GlobalFieldType;
    dataVariables?: Record<string, string>;
}

/** One of the five section settings, connected to its property in the form store (only it re-renders on a change). */
const SectionSetting = React.memo(function SectionSetting({ fieldType, dataVariables }: ISectionSettingProps) {
    const value = useSectionFormStore(
        (state) => state.properties[fieldType] ?? (fieldType === 'debug' || fieldType === 'track_clicks' ? false : ''),
    );
    const setPropertyField = useSectionFormStore((state) => state.setPropertyField);

    return (
        <GlobalFieldRenderer
            fieldType={fieldType}
            value={value}
            onChange={(next) => setPropertyField(fieldType, next)}
            dataVariables={dataVariables}
            className={styles.fullWidthLabel}
        />
    );
});

/**
 * The settings area of the section inspector: the settings every section has (css, css_mobile, debug; condition and
 * data_config are edited inline). They are properties of the section like any other, stored one value for everybody.
 */
export const SectionGlobalFields = React.memo(function SectionGlobalFields({
    globalFieldTypes,
    dataVariables
}: ISectionGlobalFieldsProps) {
    return (
        <Stack gap="md">
            {globalFieldTypes.map(fieldType => (
                <SectionSetting key={fieldType} fieldType={fieldType} dataVariables={dataVariables} />
            ))}
        </Stack>
    );
});

interface IFieldGroupProps {
    fields: ISectionField[];
    dataVariables?: Record<string, string>;
    sectionId?: number | null;
    styleName?: string;
    fieldErrors?: Record<string, string>;
}

/** Render a flat list of store-connected property fields. */
function PropertyFieldList({
    fields,
    dataVariables,
    keySuffix,
    sectionId,
    styleName,
    fieldErrors,
}: IFieldGroupProps & { keySuffix: string }) {
    return (
        <Stack gap="md">
            {fields.map((field) => (
                <SectionPropertyField
                    key={`${field.id}-${keySuffix}`}
                    field={field}
                    className={styles.fullWidthLabel}
                    dataVariables={dataVariables}
                    sectionId={sectionId}
                    styleName={styleName}
                    error={fieldErrors?.[field.name]}
                />
            ))}
        </Stack>
    );
}

/**
 * Properties — `common`-scoped, cross-platform behavior/data config + portable
 * presentation fields (not translatable, unprefixed) the shared mapper consumes for
 * both renderers. Driven solely by the backend field scope, never by the field
 * name or the `translatable` flag.
 */
export const SectionProperties = React.memo(function SectionProperties({
    fields,
    dataVariables,
    sectionId,
    styleName,
    fieldErrors,
}: IFieldGroupProps) {
    const propertyFields = fields.filter((f) => classifySectionField(f) === 'property');
    return (
        <PropertyFieldList
            fields={propertyFields}
            dataVariables={dataVariables}
            keySuffix="property"
            sectionId={sectionId}
            styleName={styleName}
            fieldErrors={fieldErrors}
        />
    );
});

/**
 * Web Properties — `web_*` fields (Mantine/web-renderer overrides). Shown
 * whenever the style exposes web fields; the web renderer always uses Mantine
 * (the legacy `use_web_style` master toggle was retired).
 */
export const SectionWebProperties = React.memo(function SectionWebProperties({
    fields,
    dataVariables
}: IFieldGroupProps) {
    const webFields = fields.filter((f) => classifySectionField(f) === 'web');
    return <PropertyFieldList fields={webFields} dataVariables={dataVariables} keySuffix="web" />;
});

/**
 * Mobile Properties — `mobile_*` fields (HeroUI Native / mobile-renderer
 * overrides). No master toggle: mobile overrides apply directly when set.
 */
export const SectionMobileProperties = React.memo(function SectionMobileProperties({
    fields,
    dataVariables
}: IFieldGroupProps) {
    const mobileFields = fields.filter((f) => classifySectionField(f) === 'mobile');
    return <PropertyFieldList fields={mobileFields} dataVariables={dataVariables} keySuffix="mobile" />;
});

interface ICrossPlatformWarningProps {
    fields: ISectionField[];
    stylePlatform: TStylePlatform;
}

/**
 * Cross-platform validation: warn when a single-platform style has values set
 * for the other platform's fields (data drift the renderer will ignore).
 */
export const CrossPlatformFieldWarning = React.memo(function CrossPlatformFieldWarning({
    fields,
    stylePlatform
}: ICrossPlatformWarningProps) {
    const properties = useSectionFormStore((state) => state.properties);
    const drifted = offPlatformFieldsWithValues(fields, properties ?? {}, stylePlatform);
    if (drifted.length === 0) return null;

    const otherPlatform = stylePlatform === 'web' ? 'mobile' : 'web';
    return (
        <Alert
            color="yellow"
            icon={<IconAlertTriangle size={16} />}
            title={`Ignored ${otherPlatform} properties`}
            variant="light"
            m="md"
        >
            <Text size="xs">
                This {stylePlatform}-only style has {otherPlatform} properties set
                ({drifted.join(', ')}). They are not rendered and should be cleared.
            </Text>
        </Alert>
    );
});

interface ISectionInformationProps {
    section: ISectionDetails;
    /** The data table of a form section. */
    dataTable?: ISectionDataTableInfo;
    readOnly: boolean;
}

/** What the section is: its name, which can be changed, and the facts about it. */
export function SectionInformation({ section, dataTable, readOnly }: ISectionInformationProps) {
    const sectionName = useSectionFormStore((state) => state.sectionName);
    const setSectionName = useSectionFormStore((state) => state.setSectionName);

    return (
        <>
            <TextInput
                label="Section name"
                description="As it stands in the tree; visitors do not see it."
                value={sectionName}
                readOnly={readOnly}
                onChange={(event) => setSectionName(event.currentTarget.value)}
            />
            <Stack gap={4}>
                <Text size="sm">{`ID: ${section.id}`}</Text>
                <Text size="sm">{`Style: ${section.style.name}`}</Text>
                <Text size="sm">{`Runs on: ${PLATFORM_BADGE[getStylePlatformByName(section.style.name)].label}`}</Text>
                <Text size="sm">{`Can have children: ${section.style.canHaveChildren ? 'yes' : 'no'}`}</Text>
                {section.style.description && <Text size="sm" c="dimmed">{section.style.description}</Text>}
            </Stack>
            {dataTable && (
                <Group gap="xs" wrap="nowrap">
                    <Text size="sm" truncate>{`Data table: ${dataTable.display_name || dataTable.name}`}</Text>
                    {dataTable.locked && (
                        <Tooltip label="Label manually locked in the Data browser — renaming the form display name no longer changes it">
                            <Badge color="orange" variant="light" size="sm" leftSection={<IconLock size={10} />}>Locked</Badge>
                        </Tooltip>
                    )}
                    <Anchor
                        size="sm"
                        href={`/admin/data?tableIds=${dataTable.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.outside}
                    >
                        Open in Data browser <IconExternalLink size={12} aria-hidden="true" />
                    </Anchor>
                </Group>
            )}
        </>
    );
}
