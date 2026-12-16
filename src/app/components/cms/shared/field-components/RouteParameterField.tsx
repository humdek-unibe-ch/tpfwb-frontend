/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert, Select, Stack, Text } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useFieldLabel } from '../../../shared/common/field-label-context';

interface IRouteParameterFieldProps {
    fieldId: number;
    value: string;
    onChange: (value: string) => void;
    dataVariables?: Record<string, string>;
    disabled: boolean;
}

/** Names after `route.` in the page's data variables (address parts). */
export function routeParameterNames(dataVariables?: Record<string, string>): string[] {
    if (!dataVariables) return [];
    const names: string[] = [];
    for (const key of Object.keys(dataVariables)) {
        if (key.startsWith('route.') && key.length > 'route.'.length) {
            names.push(key.slice('route.'.length));
        }
    }
    return names.sort((a, b) => a.localeCompare(b));
}

/**
 * Picks which part of the page address holds the record id (`load_record_from`).
 * Options come from the page's `route.*` data variables — never free typing.
 */
export function RouteParameterField({
    fieldId,
    value,
    onChange,
    dataVariables,
    disabled,
}: IRouteParameterFieldProps) {
    const fieldLabel = useFieldLabel();
    const names = routeParameterNames(dataVariables);
    const hasStoredOrphan = Boolean(value) && !names.includes(value);

    const data = [
        ...names.map((name) => ({ value: name, label: name })),
        ...(hasStoredOrphan
            ? [{ value, label: `${value} (not in the address of this page)` }]
            : []),
    ];

    if (names.length === 0 && !hasStoredOrphan) {
        return (
            <Alert
                color="yellow"
                variant="light"
                icon={<IconAlertTriangle size={16} />}
                title="No address part yet"
            >
                <Text size="sm">
                    {'This page has no changing part in its address yet. Add one under Page settings, for example /news/{record_id}.'}
                </Text>
            </Alert>
        );
    }

    return (
        <Stack gap="xs">
            <Select
                aria-labelledby={fieldLabel?.id}
                key={fieldId}
                data={data}
                value={value || null}
                onChange={(selected) => onChange(selected ?? '')}
                placeholder="Choose an address part"
                disabled={disabled}
                searchable
                clearable={false}
                nothingFoundMessage="No address parts"
            />
        </Stack>
    );
}
