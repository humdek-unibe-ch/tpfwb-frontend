/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
    Stack,
    Group,
    Select,
    Switch,
    Button,
    ActionIcon,
    Text,
    TextInput,
    Divider,
    Alert,
    NumberInput,
    Code,
} from '@mantine/core';
import { IconPlus, IconTrash, IconAlertCircle } from '@tabler/icons-react';
import type { IDataConfigSort, TDataConfigRetrieve, TDataConfigTimeRange, IQueryPreviewRequest } from '@tpfwb/shared';
import { DataFilterBuilder, type IDataColumnOption, type IVariableOption } from './DataFilterBuilder';
import { COMPLETE_RETRIEVES, normalizeDataSource, type IDataSource } from './DataConfigModal';
import { StructureTextInput, useStructureTexts } from '../text-entry/StructureTextInput';
import { useDataTables, useTableColumns } from '../../../../../hooks/useData';
import { useQueryPreview } from '../../../../../hooks/useQueryPreview';
import { TextInputWithMentions } from '../field-components/TextInputWithMentions';
import classes from './DataConfigModal.module.css';

const TIME_RANGE_OPTIONS: Array<{ value: string; label: string }> = [
    { value: '', label: 'No limit' },
    { value: 'last_hour', label: 'Last hour' },
    { value: 'last_day', label: 'Last day' },
    { value: 'last_week', label: 'Last week' },
    { value: 'last_month', label: 'Last month' },
    { value: 'last_year', label: 'Last year' },
];

function savedDataSources(raw: string | null | undefined): IDataSource[] {
    try {
        const parsed: unknown = JSON.parse(raw ?? '');
        return Array.isArray(parsed) ? parsed.map((source) => normalizeDataSource(source as Partial<IDataSource>)) : [];
    } catch {
        return [];
    }
}

interface IDataSourceFormProps {
    dataSource: IDataSource;
    onChange: (dataSource: IDataSource) => void;
    index: number;
    dataVariables?: Record<string, string>;
    fieldErrors?: Record<string, string>;
}

const RETRIEVE_OPTIONS = [
    { value: 'first', label: 'First Record' },
    { value: 'last', label: 'Last Record' },
    { value: 'all', label: 'All Records' },
    { value: 'all_as_array', label: 'All as Array' },
    { value: 'JSON', label: 'JSON Format' }
];

function tableNameOf(table: number | string, tables: Array<{ id: number; name: string }>): string {
    if (typeof table === 'number') {
        return tables.find((item) => item.id === table)?.name ?? String(table);
    }
    const asId = Number.parseInt(table, 10);
    if (String(asId) === table) {
        return tables.find((item) => item.id === asId)?.name ?? table;
    }
    return table;
}

function tableIdOf(table: number | string, tables: Array<{ id: number; name: string }>): number | undefined {
    if (typeof table === 'number') {
        return table;
    }
    const byName = tables.find((item) => item.name === table);
    if (byName) {
        return byName.id;
    }
    const asId = Number.parseInt(table, 10);
    return Number.isFinite(asId) && asId > 0 ? asId : undefined;
}

export function DataSourceForm({ dataSource, onChange, index, dataVariables, fieldErrors }: IDataSourceFormProps) {
    const { data: tablesResp, isLoading: isTablesLoading } = useDataTables();
    const tables = useMemo(() => tablesResp?.dataTables ?? [], [tablesResp?.dataTables]);
    const selectedTableName = tableNameOf(dataSource.table, tables);
    const selectedTableId = tableIdOf(dataSource.table, tables);
    const { data: columnsResp, isLoading: isColumnsLoading } = useTableColumns(selectedTableName || undefined);

    const structureTexts = useStructureTexts();
    const savedConfig = structureTexts?.savedValues.data_config;
    const { scopeSaved, savedHolders } = useMemo(() => {
        const saved = savedDataSources(savedConfig).find((source) => source.scope !== '' && source.scope === dataSource.scope);
        return {
            scopeSaved: saved !== undefined,
            savedHolders: new Set((saved?.fields ?? []).map((field) => field.field_holder).filter((holder) => holder !== '')),
        };
    }, [savedConfig, dataSource.scope]);

    const tableOptions = useMemo(() => {
        return tables.map((t) => ({ value: t.name, label: t.displayName ? `${t.displayName} (${t.name})` : t.name }));
    }, [tables]);

    const columnOptions = useMemo((): IDataColumnOption[] => {
        const seen = new Set<string>();
        const options: IDataColumnOption[] = [];
        for (const col of columnsResp?.columns ?? []) {
            if (!col.fieldKey || seen.has(col.fieldKey)) {
                continue;
            }
            seen.add(col.fieldKey);
            options.push({
                value: col.fieldKey,
                label: col.displayName && col.displayName !== '' ? `${col.displayName} (${col.fieldKey})` : col.fieldKey,
                type: col.isFile ? 'file' : col.fieldKey === 'entry_date' ? 'datetime' : 'text',
            });
        }
        if (!seen.has('entry_date')) {
            options.push({ value: 'entry_date', label: 'Entry date', type: 'datetime' });
        }
        return options;
    }, [columnsResp?.columns]);

    const variableOptions = useMemo((): IVariableOption[] => {
        return Object.entries(dataVariables ?? {}).map(([value, label]) => ({ value, label }));
    }, [dataVariables]);

    const complete = COMPLETE_RETRIEVES.includes(dataSource.retrieve);
    const sortRows = dataSource.sort ?? [];

    const dataSourceRef = useRef(dataSource);
    useEffect(() => {
        dataSourceRef.current = dataSource;
    }, [dataSource]);

    const handleFieldChange = useCallback(<K extends keyof IDataSource>(field: K, value: IDataSource[K]) => {
        onChange({ ...dataSourceRef.current, [field]: value });
    }, [onChange]);

    const handleRetrieveChange = useCallback((value: string | null) => {
        const current = dataSourceRef.current;
        const retrieve = (value ?? 'first') as TDataConfigRetrieve;
        const next: IDataSource = { ...current, retrieve };
        if (COMPLETE_RETRIEVES.includes(retrieve)) {
            if (typeof next.limit !== 'number') {
                next.limit = 100;
            }
            if (!next.sort || next.sort.length === 0) {
                next.sort = [{ column: 'entry_date', direction: 'desc' }];
            }
        }
        onChange(next);
    }, [onChange]);

    const handleAddField = useCallback(() => {
        handleFieldChange('fields', [...dataSource.fields, { field_name: '', field_holder: '' }] as IDataSource['fields']);
    }, [dataSource.fields, handleFieldChange]);

    const handleRemoveField = useCallback((fieldIndex: number) => {
        handleFieldChange('fields', dataSource.fields.filter((_, i) => i !== fieldIndex) as IDataSource['fields']);
    }, [dataSource.fields, handleFieldChange]);

    const handleUpdateField = useCallback((fieldIndex: number, fieldKey: 'field_name' | 'field_holder', value: string) => {
        const updatedFields = [...dataSource.fields];
        updatedFields[fieldIndex] = { ...updatedFields[fieldIndex], [fieldKey]: value };
        handleFieldChange('fields', updatedFields as IDataSource['fields']);
    }, [dataSource.fields, handleFieldChange]);

    const handleAddMapField = useCallback(() => {
        handleFieldChange('map_fields', [...dataSource.map_fields, { field_name: '', field_new_name: '' }]);
    }, [dataSource.map_fields, handleFieldChange]);

    const handleRemoveMapField = useCallback((mapFieldIndex: number) => {
        handleFieldChange('map_fields', dataSource.map_fields.filter((_, i) => i !== mapFieldIndex));
    }, [dataSource.map_fields, handleFieldChange]);

    const handleUpdateMapField = useCallback((mapFieldIndex: number, fieldKey: string, value: string) => {
        const updatedMapFields = [...dataSource.map_fields];
        updatedMapFields[mapFieldIndex] = { ...updatedMapFields[mapFieldIndex], [fieldKey]: value };
        handleFieldChange('map_fields', updatedMapFields);
    }, [dataSource.map_fields, handleFieldChange]);

    const updateSort = (next: IDataConfigSort[]) => handleFieldChange('sort', next);

    const limitFromInput = (value: number | string): number | undefined => {
        if (value === '' || value === null || value === undefined) {
            return undefined;
        }
        const numeric = typeof value === 'number' ? value : Number(value);
        return Number.isFinite(numeric) ? numeric : undefined;
    };

    const commitLimitFromInput = (raw: string) => {
        const next = limitFromInput(raw);
        if (next !== dataSource.limit) {
            handleFieldChange('limit', next);
        }
    };

    const previewPayload = useMemo((): IQueryPreviewRequest | null => {
        if (selectedTableId === undefined) {
            return null;
        }
        return {
            table: selectedTableId,
            filter: dataSource.filter,
            time_range: dataSource.time_range ?? null,
            sort: dataSource.sort ?? null,
            limit: dataSource.limit,
            current_user: dataSource.current_user,
        };
    }, [selectedTableId, dataSource.filter, dataSource.time_range, dataSource.sort, dataSource.limit, dataSource.current_user]);

    const previewQuery = useQueryPreview(previewPayload, previewPayload !== null);

    return (
        <Stack gap="lg">
            <Text size="lg" fw={600}>
                Data Source {index + 1} Configuration
            </Text>

            <div className={classes.formGrid}>
                <div className={classes.gridCol2}>
                    <TextInput
                        label="Scope"
                        placeholder="Enter scope name"
                        value={dataSource.scope}
                        onChange={(e) => handleFieldChange('scope', e.currentTarget.value)}
                        readOnly={scopeSaved}
                        required
                        description={scopeSaved ? 'Saved: its texts are stored under this name' : 'Set data source scope name'}
                    />
                </div>

                <div className={classes.gridCol6}>
                    <Select
                        label="Table Name"
                        placeholder="Select table"
                        data={tableOptions}
                        value={selectedTableName || null}
                        onChange={(value) => handleFieldChange('table', value || '')}
                        required
                        searchable
                        description="The name of the form that we want to load"
                        disabled={isTablesLoading}
                    />
                </div>

                <div className={classes.gridCol2}>
                    <Select
                        label="Return"
                        data={RETRIEVE_OPTIONS}
                        value={dataSource.retrieve}
                        onChange={handleRetrieveChange}
                        required
                        description="Return format for the data"
                    />
                </div>

                <div className={classes.gridCol2}>
                    <Switch
                        label="All fields"
                        description="Load all fields for the selected table"
                        checked={dataSource.all_fields}
                        onChange={(e) => handleFieldChange('all_fields', e.target.checked)}
                        mt="xl"
                    />
                </div>
            </div>

            <div className={classes.formGrid}>
                <div className={classes.gridCol6}>
                    <Switch
                        label="Data for the logged user"
                        description="If true, the loaded data is for the logged user, if false the loaded data is for all users in the system"
                        checked={dataSource.current_user}
                        onChange={(e) => handleFieldChange('current_user', e.target.checked)}
                    />
                </div>

                <div className={classes.gridCol12}>
                    <Text fw={500} mb="xs">Filter</Text>
                    {fieldErrors?.filter && (
                        <Text size="sm" c="red" mb="xs">{fieldErrors.filter}</Text>
                    )}
                    <DataFilterBuilder
                        value={dataSource.filter}
                        onChange={(value) => handleFieldChange('filter', value)}
                        columns={columnOptions}
                        dataVariables={variableOptions}
                    />
                </div>

                <div className={classes.gridCol4}>
                    <Select
                        label="Time range"
                        data={TIME_RANGE_OPTIONS}
                        value={dataSource.time_range ?? ''}
                        onChange={(value) => handleFieldChange('time_range', (value || null) as TDataConfigTimeRange | null)}
                        allowDeselect={false}
                        error={fieldErrors?.time_range}
                    />
                </div>

                <div className={classes.gridCol4}>
                    <NumberInput
                        label="Limit"
                        value={dataSource.limit ?? ''}
                        onChange={(value) => handleFieldChange('limit', limitFromInput(value))}
                        onBlur={(event) => commitLimitFromInput(event.currentTarget.value)}
                        min={1}
                        max={1000}
                        required={complete}
                        error={fieldErrors?.limit}
                        description={complete ? 'Required for a complete read' : 'Used when the read returns every matching row'}
                    />
                </div>
            </div>

            <Stack gap="xs">
                <Group justify="space-between">
                    <Text fw={500}>Sort</Text>
                    <Button
                        size="xs"
                        variant="light"
                        leftSection={<IconPlus size={14} />}
                        disabled={sortRows.length >= 3}
                        onClick={() => updateSort([...sortRows, { column: 'entry_date', direction: 'desc' }])}
                    >
                        Add sort
                    </Button>
                </Group>
                {fieldErrors?.sort && (
                    <Text size="sm" c="red">{fieldErrors.sort}</Text>
                )}
                {sortRows.map((item, sortIndex) => (
                    <Group key={sortIndex} gap="sm" align="flex-end">
                        <Select
                            label={sortIndex === 0 ? 'Column' : undefined}
                            data={columnOptions.map((option) => ({ value: option.value, label: option.label }))}
                            value={item.column || null}
                            onChange={(value) => {
                                const next = [...sortRows];
                                next[sortIndex] = { ...item, column: value ?? '' };
                                updateSort(next);
                            }}
                            searchable
                            style={{ flex: 1 }}
                        />
                        <Select
                            label={sortIndex === 0 ? 'Direction' : undefined}
                            data={[
                                { value: 'asc', label: 'Ascending' },
                                { value: 'desc', label: 'Descending' },
                            ]}
                            value={item.direction}
                            onChange={(value) => {
                                const next = [...sortRows];
                                next[sortIndex] = { ...item, direction: value === 'asc' ? 'asc' : 'desc' };
                                updateSort(next);
                            }}
                            allowDeselect={false}
                        />
                        <ActionIcon
                            color="red"
                            variant="subtle"
                            aria-label={`Remove sort ${sortIndex + 1}`}
                            onClick={() => updateSort(sortRows.filter((_, i) => i !== sortIndex))}
                        >
                            <IconTrash size={14} />
                        </ActionIcon>
                    </Group>
                ))}
                {complete && sortRows.length === 0 && (
                    <Text size="xs" c="dimmed">A complete read needs at least one sort. The default is entry date, newest first.</Text>
                )}
            </Stack>

            {previewPayload !== null && (
                <Stack gap="xs">
                    <Text size="sm" fw={500}>Preview</Text>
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
                    {previewQuery.data && (
                        <Code block>{JSON.stringify({
                            filter: previewQuery.data.prepared_filter,
                            errors: previewQuery.data.errors,
                        }, null, 2)}</Code>
                    )}
                </Stack>
            )}

            {!dataSource.all_fields && (
                <>
                    <Divider label="Fields Configuration" labelPosition="center" />

                    <div className={classes.fieldArray}>
                        <div className={classes.fieldArrayHeader}>
                            <Text fw={500}>Fields</Text>
                            <Button
                                size="xs"
                                variant="light"
                                leftSection={<IconPlus size={14} />}
                                onClick={handleAddField}
                            >
                                Add Field
                            </Button>
                        </div>

                        {dataSource.fields.length === 0 ? (
                            <Alert variant="light" color="blue" icon={<IconAlertCircle size={16} />}>
                                No fields configured. Click &quot;Add Field&quot; to specify which fields to load.
                            </Alert>
                        ) : (
                            <Stack gap="sm">
                                {dataSource.fields.map((field, fieldIndex) => (
                                    <div key={fieldIndex} className={classes.fieldArrayItem}>
                                        <Group justify="space-between" mb="sm">
                                            <Text size="sm" fw={500}>Field {fieldIndex + 1}</Text>
                                            <ActionIcon aria-label={`Remove field ${fieldIndex + 1}`}
                                                color="red"
                                                variant="subtle"
                                                size="sm"
                                                onClick={() => handleRemoveField(fieldIndex)}
                                            >
                                                <IconTrash size={14} />
                                            </ActionIcon>
                                        </Group>

                                        <div className={classes.formGrid}>
                                            <div className={classes.gridCol4}>
                                                <Select
                                                    label="Field Name"
                                                    placeholder="Select field"
                                                    data={columnOptions.map((option) => ({ value: option.value, label: option.label }))}
                                                    value={field.field_name ?? ''}
                                                    onChange={(value) => handleUpdateField(fieldIndex, 'field_name', value || '')}
                                                    searchable
                                                    required
                                                    description="The field name in the form or table"
                                                    disabled={isColumnsLoading || !dataSource.table}
                                                />
                                            </div>
                                            <div className={classes.gridCol4}>
                                                {savedHolders.has(field.field_holder) ? (
                                                    <TextInput
                                                        label="Field Holder"
                                                        value={field.field_holder}
                                                        readOnly
                                                        description="Saved: its texts are stored under this name"
                                                    />
                                                ) : (
                                                    <TextInputWithMentions
                                                        fieldId={index * 100 + fieldIndex * 10 + 2}
                                                        label="Field Holder"
                                                        placeholder="var_name"
                                                        value={field.field_holder ?? ''}
                                                        onChange={(value) => handleUpdateField(fieldIndex, 'field_holder', value)}
                                                        required
                                                        description="Variable name to use in templates ({{var_name}})"
                                                        dataVariables={dataVariables}
                                                    />
                                                )}
                                            </div>
                                            <div className={classes.gridCol4}>
                                                {structureTexts === null ? (
                                                    <Text size="xs" c="dimmed">The text shown when the field is not found is edited in the section inspector.</Text>
                                                ) : dataSource.scope.trim() !== '' && (field.field_holder ?? '').trim() !== '' ? (
                                                    <StructureTextInput
                                                        fieldName="data_config"
                                                        slot={{ itemId: dataSource.scope, childId: field.field_holder ?? '', part: 'not_found_text' }}
                                                        title="Not Found Text"
                                                        help="Text to show if field is not found"
                                                    />
                                                ) : (
                                                    <Text size="xs" c="dimmed">Set the scope and the field holder to add the text shown when the field is not found.</Text>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </Stack>
                        )}
                    </div>
                </>
            )}

            {dataSource.retrieve === 'JSON' && (
                <>
                    <Divider label="Map Fields Configuration" labelPosition="center" />

                    <div className={classes.fieldArray}>
                        <div className={classes.fieldArrayHeader}>
                            <Text fw={500}>Map Fields</Text>
                            <Button
                                size="xs"
                                variant="light"
                                leftSection={<IconPlus size={14} />}
                                onClick={handleAddMapField}
                            >
                                Add Map Field
                            </Button>
                        </div>

                        {dataSource.map_fields.length === 0 ? (
                            <Alert variant="light" color="blue" icon={<IconAlertCircle size={16} />}>
                                No field mappings configured. Add mappings to rename fields in JSON output.
                            </Alert>
                        ) : (
                            <Stack gap="sm">
                                {dataSource.map_fields.map((mapField, mapFieldIndex) => (
                                    <div key={mapFieldIndex} className={classes.fieldArrayItem}>
                                        <Group justify="space-between" mb="sm">
                                            <Text size="sm" fw={500}>Map Field {mapFieldIndex + 1}</Text>
                                            <ActionIcon aria-label={`Remove map field ${mapFieldIndex + 1}`}
                                                color="red"
                                                variant="subtle"
                                                size="sm"
                                                onClick={() => handleRemoveMapField(mapFieldIndex)}
                                            >
                                                <IconTrash size={14} />
                                            </ActionIcon>
                                        </Group>

                                        <div className={classes.formGrid}>
                                            <div className={classes.gridCol6}>
                                                <Select
                                                    label="Field Name"
                                                    placeholder="Select source field"
                                                    data={columnOptions.map((option) => ({ value: option.value, label: option.label }))}
                                                    value={mapField.field_name}
                                                    onChange={(value) => handleUpdateMapField(mapFieldIndex, 'field_name', value || '')}
                                                    searchable
                                                    required
                                                    description="Take values from this field"
                                                    disabled={isColumnsLoading || !dataSource.table}
                                                />
                                            </div>
                                            <div className={classes.gridCol6}>
                                                <TextInputWithMentions
                                                    fieldId={index * 100 + mapFieldIndex * 10 + 4}
                                                    label="New Field Name"
                                                    placeholder="new_field_name"
                                                    value={mapField.field_new_name}
                                                    onChange={(value) => handleUpdateMapField(mapFieldIndex, 'field_new_name', value)}
                                                    required
                                                    description="The new name that will be created"
                                                    dataVariables={dataVariables}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </Stack>
                        )}
                    </div>
                </>
            )}
        </Stack>
    );
}
