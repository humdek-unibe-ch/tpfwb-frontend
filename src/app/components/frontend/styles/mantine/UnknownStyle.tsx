/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';
import type React from 'react';
import { Alert, Text, Code, Group } from '@mantine/core';
import { IconAlertTriangle, IconCode } from '@tabler/icons-react';
import { type IBaseStyle } from '../../../../../types/common/styles.types';
import { useSystemText } from '../../../../../hooks/useSystemText';

/**
 * Props interface for UnknownStyle component
 * Accepts any style that extends IBaseStyle (including unknown styles)
 */
interface IUnknownStyleProps {
    style: IBaseStyle & { style_name: string };
}

/**
 * UnknownStyle component displays a clear error message when encountering an unsupported style
 * This helps developers and users understand that a style is not implemented yet
 */
const UnknownStyle: React.FC<IUnknownStyleProps> = ({ style }) => {
    const t = useSystemText();
    // Extract basic information from the style
    const styleName = style.style_name;
    const styleId = style.id;
    const cssClass = "unknown-style section-" + styleId + " " + (style.css ?? '');

    return (
        <Alert
            variant="light"
            color="orange"
            title={t('web.unknown.unknown_style_component')}
            icon={<IconAlertTriangle size={20} />}
            className={cssClass}
            style={{ border: '2px dashed #fd7e14' }}
        >
            <Text size="sm" mb="xs">
                {t('web.unknown.style_component')} <Code color="orange">{styleName}</Code> {t('web.unknown.id')}{styleId}{t('web.unknown.not_currently_supported_implemented')}
            </Text>

            <Group gap="xs" mb="sm">
                <IconCode size={16} />
                <Text size="sm" fw={500}>{t('web.unknown.style_information')}</Text>
            </Group>

            <Text size="xs" c="dimmed" component="div" mb="sm">
                <div>{t('web.unknown.style_name')} <Code>{styleName}</Code></div>
                <div>{t('web.unknown.style_id')} <Code>{styleId}</Code></div>
            </Text>

            <Text size="xs" c="dimmed">
                {t('web.unknown.component_will_not_render')}
            </Text>

            {/* Render children if any exist */}
            {style.children && Array.isArray(style.children) && style.children.length > 0 && (
                <Text size="xs" mt="sm" fw={500}>
                    {style.children.length === 1
                        ? t('web.unknown.children_one')
                        : t('web.unknown.children_many', { count: style.children.length })}
                </Text>
            )}
        </Alert>
    );
};

export default UnknownStyle;
