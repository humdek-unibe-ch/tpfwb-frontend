/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import {
    Button,
    Group,
    Stack,
    Text,
    LoadingOverlay,
    Alert,
    Tabs,
    Card,
    Badge,
    ActionIcon
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertTriangle, IconCheck, IconX, IconPlus, IconTrash } from '@tabler/icons-react';
import type { IDataConfigEntry, IDataConfigSort, IDataFilterGroup, TDataConfigRetrieve, TDataConfigTimeRange } from '@tpfwb/shared';
import { ModalWrapper } from '../../../shared/common/CustomModal';
import { getApiErrorText } from '../../../../../utils/mutation-error-handler';
import { DataSourceForm } from './DataSourceForm';
import classes from './DataConfigModal.module.css';

export const COMPLETE_RETRIEVES: ReadonlyArray<TDataConfigRetrieve> = ['all', 'all_as_array', 'JSON'];

export type IDataSource = IDataConfigEntry & {
    current_user: boolean;
    all_fields: boolean;
    retrieve: TDataConfigRetrieve;
    filter: IDataFilterGroup | null;
    fields: Array<{ field_name: string; field_holder: string }>;
    map_fields: Array<{ field_name: string; field_new_name: string }>;
};

const TIME_RANGES: ReadonlyArray<TDataConfigTimeRange> = ['last_hour', 'last_day', 'last_week', 'last_month', 'last_year'];

export function createEmptyDataSource(): IDataSource {
    return {
        current_user: true,
        all_fields: true,
        scope: '',
        table: '',
        retrieve: 'first',
        filter: null,
        fields: [],
        map_fields: [],
    };
}

function isFilterGroup(value: unknown): value is IDataFilterGroup {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        && ((value as IDataFilterGroup).mode === 'and' || (value as IDataFilterGroup).mode === 'or')
        && Array.isArray((value as IDataFilterGroup).children);
}

function asSort(value: unknown): IDataConfigSort[] | undefined {
    if (!Array.isArray(value)) {
        return undefined;
    }
    const sort: IDataConfigSort[] = [];
    for (const item of value) {
        if (typeof item !== 'object' || item === null) {
            continue;
        }
        const column = (item as IDataConfigSort).column;
        const direction = (item as IDataConfigSort).direction;
        if (typeof column === 'string' && (direction === 'asc' || direction === 'desc')) {
            sort.push({ column, direction });
        }
    }
    return sort;
}

function asTimeRange(value: unknown): TDataConfigTimeRange | null | undefined {
    if (value === null || value === undefined || value === '') {
        return value === undefined ? undefined : null;
    }
    return TIME_RANGES.includes(value as TDataConfigTimeRange) ? (value as TDataConfigTimeRange) : undefined;
}

/** Entry-list and older configs often omit optional arrays; fill defaults before editing. */
export function normalizeDataSource(source: Partial<IDataSource> & { filter?: unknown; table?: unknown }): IDataSource {
    const defaults = createEmptyDataSource();
    const retrieve = (source.retrieve ?? defaults.retrieve) as TDataConfigRetrieve;
    const complete = COMPLETE_RETRIEVES.includes(retrieve);
    const sort = asSort(source.sort);
    const limit = typeof source.limit === 'number' ? source.limit : undefined;
    return {
        ...defaults,
        ...source,
        scope: source.scope ?? '',
        table: source.table ?? '',
        filter: isFilterGroup(source.filter) ? source.filter : null,
        retrieve,
        current_user: source.current_user ?? defaults.current_user,
        all_fields: source.all_fields ?? true,
        time_range: asTimeRange(source.time_range) ?? null,
        sort: complete ? (sort && sort.length > 0 ? sort : [{ column: 'entry_date', direction: 'desc' }]) : sort,
        limit: complete ? (limit ?? 100) : limit,
        fields: Array.isArray(source.fields)
            ? source.fields.map((field) => ({ field_name: field.field_name ?? '', field_holder: field.field_holder ?? '' }))
            : [],
        map_fields: Array.isArray(source.map_fields) ? source.map_fields : [],
    };
}

function serializeEntry(source: IDataSource): IDataConfigEntry {
    const entry: IDataConfigEntry = {
        scope: source.scope.trim(),
        table: source.table,
        retrieve: source.retrieve,
        current_user: source.current_user,
        filter: source.filter,
        all_fields: source.all_fields,
        fields: source.fields,
        map_fields: source.map_fields,
    };
    if (source.time_range) {
        entry.time_range = source.time_range;
    }
    if (source.sort && source.sort.length > 0) {
        entry.sort = source.sort;
    }
    if (typeof source.limit === 'number') {
        entry.limit = source.limit;
    }
    return entry;
}

function apiErrorPath(error: unknown): string | undefined {
    const path = (error as { response?: { data?: { meta?: { path?: unknown } } } } | null)?.response?.data?.meta?.path;
    return typeof path === 'string' && path !== '' ? path : undefined;
}

function sourcesFromInitial(opened: boolean, initialValue: string | undefined): IDataSource[] {
    if (!opened || !initialValue) {
        return [];
    }
    try {
        const parsed = JSON.parse(initialValue);
        return Array.isArray(parsed) ? parsed.map((source) => normalizeDataSource(source as Partial<IDataSource>)) : [];
    } catch {
        return [];
    }
}

interface IDataConfigModalProps {
    opened: boolean;
    onClose: () => void;
    onSave: (dataConfig: IDataSource[]) => void | Promise<void>;
    initialValue?: string;
    title?: string;
    dataVariables?: Record<string, string>;
}

export function DataConfigModal({
    opened,
    onClose,
    onSave,
    initialValue,
    title = "Data Config Builder",
    dataVariables
}: IDataConfigModalProps) {
    const [dataSources, setDataSources] = useState<IDataSource[]>(() => sourcesFromInitial(opened, initialValue));
    const [activeTab, setActiveTab] = useState<string>('0');
    const [isSaving, setIsSaving] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<Record<number, Record<string, string>>>({});

    const [prevOpened, setPrevOpened] = useState(opened);
    const [prevInitialValue, setPrevInitialValue] = useState(initialValue);
    if (prevOpened !== opened || prevInitialValue !== initialValue) {
        setPrevOpened(opened);
        setPrevInitialValue(initialValue);
        setFieldErrors({});
        setDataSources(sourcesFromInitial(opened, initialValue));
        setActiveTab('0');
    }

    const handleAddDataSource = () => {
        const newDataSource = createEmptyDataSource();
        const updatedSources = [...dataSources, newDataSource];
        setDataSources(updatedSources);
        setActiveTab((updatedSources.length - 1).toString());
    };

    const handleRemoveDataSource = (index: number) => {
        const updatedSources = dataSources.filter((_, i) => i !== index);
        setDataSources(updatedSources);

        if (updatedSources.length === 0) {
            setActiveTab('0');
        } else if (parseInt(activeTab) >= updatedSources.length) {
            setActiveTab((updatedSources.length - 1).toString());
        }
    };

    const handleUpdateDataSource = (index: number, updatedSource: IDataSource) => {
        setDataSources((current) => {
            const updatedSources = [...current];
            updatedSources[index] = updatedSource;
            return updatedSources;
        });
        setFieldErrors((current) => {
            if (current[index] === undefined) {
                return current;
            }
            const next = { ...current };
            delete next[index];
            return next;
        });
    };

    const handleSave = async () => {
        setIsSaving(true);

        try {
            const errors: string[] = [];
            const nextFieldErrors: Record<number, Record<string, string>> = {};

            dataSources.forEach((source, index) => {
                if (!source.scope.trim()) {
                    errors.push(`Data Source ${index + 1}: Scope is required`);
                }
                if (String(source.table).trim() === '') {
                    errors.push(`Data Source ${index + 1}: Table name is required`);
                }
                if (!source.all_fields && (source.fields?.length ?? 0) === 0) {
                    errors.push(`Data Source ${index + 1}: Fields are required when "All fields" is disabled`);
                }
                if (COMPLETE_RETRIEVES.includes(source.retrieve)) {
                    const fieldError: Record<string, string> = {};
                    if (typeof source.limit !== 'number' || source.limit < 1 || source.limit > 1000) {
                        fieldError.limit = 'A complete read needs a limit from 1 to 1000.';
                    }
                    if (!source.sort || source.sort.length === 0 || source.sort.some((item) => item.column.trim() === '')) {
                        fieldError.sort = 'A complete read needs at least one sort.';
                    }
                    if (Object.keys(fieldError).length > 0) {
                        nextFieldErrors[index] = fieldError;
                    }
                }
            });

            if (Object.keys(nextFieldErrors).length > 0) {
                setFieldErrors(nextFieldErrors);
                const first = Number(Object.keys(nextFieldErrors)[0]);
                setActiveTab(String(first));
                return;
            }

            if (errors.length > 0) {
                notifications.show({
                    title: 'Validation Error',
                    message: errors.join('\n'),
                    color: 'red',
                    icon: <IconAlertTriangle size={16} />,
                    autoClose: false
                });
                return;
            }

            const saved = dataSources.map((source) => serializeEntry(source) as IDataSource);
            await onSave(saved);

            notifications.show({
                title: 'Success',
                message: 'Data configuration saved successfully',
                color: 'green',
                icon: <IconCheck size={16} />
            });

            onClose();
        } catch (error) {
            const path = apiErrorPath(error);
            const message = getApiErrorText(error) ?? 'Failed to save data configuration';
            const match = path?.match(/^\[(\d+)\]\.(\w+)/);
            if (match) {
                const index = Number(match[1]);
                const field = match[2];
                setActiveTab(String(index));
                setFieldErrors({ [index]: { [field]: message } });
            }
            notifications.show({
                title: 'Error',
                message,
                color: 'red',
                icon: <IconX size={16} />
            });
        } finally {
            setIsSaving(false);
        }
    };

    const handleClose = () => {
        setDataSources([]);
        setActiveTab('0');
        setFieldErrors({});
        onClose();
    };

    return (
        <ModalWrapper
            opened={opened}
            onClose={handleClose}
            title={title}
            size="90vw"
            onSave={handleSave}
            onCancel={handleClose}
            isLoading={isSaving}
            saveLabel="Save Configuration"
            cancelLabel="Cancel"
            disabled={false}
            scrollAreaHeight="70vh"
            modalStyles={{
                content: { height: '90vh' },
            }}
        >
            <LoadingOverlay visible={isSaving} />

            <Stack gap="md">
                {dataSources.length === 0 ? (
                    <Alert variant="light" color="blue" icon={<IconPlus size={16} />}>
                        <Text>No data sources configured. Click &quot;Add Data Source&quot; to get started.</Text>
                    </Alert>
                ) : (
                    <Tabs value={activeTab} onChange={(value) => setActiveTab(value || '0')} className={classes.tabs}>
                        <Group justify="space-between" mb="sm">
                            <Tabs.List>
                                {dataSources.map((source, index) => (
                                    <Tabs.Tab
                                        key={index}
                                        value={index.toString()}
                                        rightSection={
                                            <ActionIcon
                                                component="div"
                                                size="xs"
                                                color="red"
                                                variant="subtle"
                                                aria-label={`Remove Data Source ${index + 1}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleRemoveDataSource(index);
                                                }}
                                            >
                                                <IconTrash size={12} />
                                            </ActionIcon>
                                        }
                                    >
                                        <Group gap="xs">
                                            <Text size="sm">
                                                Data Source {index + 1}
                                            </Text>
                                            {source.scope && (
                                                <Badge size="xs" variant="light">
                                                    {source.scope}
                                                </Badge>
                                            )}
                                        </Group>
                                    </Tabs.Tab>
                                ))}
                            </Tabs.List>
                        </Group>

                        {dataSources.map((source, index) => (
                            <Tabs.Panel key={index} value={index.toString()}>
                                <Card withBorder p="lg">
                                    <DataSourceForm
                                        dataSource={source}
                                        onChange={(updatedSource) => handleUpdateDataSource(index, updatedSource)}
                                        index={index}
                                        dataVariables={dataVariables}
                                        fieldErrors={fieldErrors[index]}
                                    />
                                </Card>
                            </Tabs.Panel>
                        ))}
                    </Tabs>
                )}

                <Group justify="flex-start">
                    <Button
                        variant="light"
                        leftSection={<IconPlus size={16} />}
                        onClick={handleAddDataSource}
                    >
                        Add Data Source
                    </Button>
                </Group>
            </Stack>
        </ModalWrapper>
    );
}
