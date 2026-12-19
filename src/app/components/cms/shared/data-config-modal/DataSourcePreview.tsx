/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import { Alert, Stack, Table, Text, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import type { IQueryPreviewRequest } from '@tpfwb/shared';
import type { IDataColumnOption } from './DataFilterBuilder';
import type { IDataSource } from './DataConfigModal';
import { useQueryPreview } from '../../../../../hooks/useQueryPreview';

interface IDataSourcePreviewProps {
    tableId: number;
    dataSource: IDataSource;
    columns: IDataColumnOption[];
}

const ROUTE_TOKEN = /\{\{\s*route\.([^{}#\s/][^{}]*?)\s*\}\}/g;

function routeParamNames(filter: IDataSource['filter']): string[] {
    const names: string[] = [];
    const seen = new Set<string>();
    const text = JSON.stringify(filter ?? null);
    for (const match of text.matchAll(ROUTE_TOKEN)) {
        const name = match[1]?.trim() ?? '';
        if (name !== '' && !seen.has(name)) {
            seen.add(name);
            names.push(name);
        }
    }
    return names;
}

function columnLabel(columns: IDataColumnOption[], key: string): string {
    return columns.find((column) => column.value === key)?.label ?? key;
}

function visibleRowKeys(row: Record<string, string | null>): string[] {
    return ['entry_date', ...Object.keys(row).filter((key) => key !== 'record_id' && key !== 'entry_date')];
}

export function DataSourcePreview({ tableId, dataSource, columns }: IDataSourcePreviewProps) {
    const [samples, setSamples] = useState<Record<string, string>>({});
    const paramNames = useMemo(() => routeParamNames(dataSource.filter), [dataSource.filter]);

    const payload = useMemo((): IQueryPreviewRequest => {
        const route_params: Record<string, string> = {};
        for (const name of paramNames) {
            const value = samples[name];
            if (value !== undefined && value !== '') {
                route_params[name] = value;
            }
        }
        return {
            table: tableId,
            filter: dataSource.filter,
            time_range: dataSource.time_range ?? null,
            sort: dataSource.sort ?? null,
            limit: dataSource.limit,
            current_user: dataSource.current_user,
            retrieve: dataSource.retrieve,
            route_params,
        };
    }, [
        tableId,
        dataSource.filter,
        dataSource.time_range,
        dataSource.sort,
        dataSource.limit,
        dataSource.current_user,
        dataSource.retrieve,
        paramNames,
        samples,
    ]);

    const [debouncedPayload] = useDebouncedValue(payload, 400);
    const previewQuery = useQueryPreview(debouncedPayload, true);
    const rows = previewQuery.data?.rows;
    const firstRow = Array.isArray(rows) && rows.length > 0 ? rows[0] : undefined;
    const tableKeys = firstRow ? visibleRowKeys(firstRow) : ['entry_date'];

    return (
        <Stack gap="xs">
            <Text size="sm" fw={500}>Preview</Text>
            {paramNames.map((name) => (
                <TextInput
                    key={name}
                    label={`Sample value for {{route.${name}}}`}
                    value={samples[name] ?? ''}
                    onChange={(event) => {
                        const value = event.currentTarget.value;
                        setSamples((current) => ({ ...current, [name]: value }));
                    }}
                />
            ))}
            {previewQuery.isFetching && (
                <Text size="xs" c="dimmed">Preparing preview...</Text>
            )}
            {previewQuery.data?.errors.map((message: string) => (
                <Alert key={message} color="red" variant="light" title="Filter error">
                    {message}
                </Alert>
            ))}
            {previewQuery.data?.warnings.map((message: string) => (
                <Alert key={message} color="yellow" variant="light" title="Preview warning">
                    {message}
                </Alert>
            ))}
            {Array.isArray(rows) && rows.length === 0 && (
                <Text size="sm">No record matches.</Text>
            )}
            {Array.isArray(rows) && rows.length > 0 && (
                <>
                    <Text size="sm">{`First ${rows.length} records the page would show`}</Text>
                    <Table.ScrollContainer minWidth={400}>
                        <Table highlightOnHover verticalSpacing="sm">
                            <Table.Thead>
                                <Table.Tr>
                                    {tableKeys.map((key) => (
                                        <Table.Th key={key}>{columnLabel(columns, key)}</Table.Th>
                                    ))}
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {rows.map((row, index) => (
                                    <Table.Tr key={row.record_id ?? String(index)}>
                                        {tableKeys.map((key) => (
                                            <Table.Td key={key}>
                                                <Text size="sm" lineClamp={1}>{row[key] ?? ''}</Text>
                                            </Table.Td>
                                        ))}
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>
                </>
            )}
        </Stack>
    );
}
