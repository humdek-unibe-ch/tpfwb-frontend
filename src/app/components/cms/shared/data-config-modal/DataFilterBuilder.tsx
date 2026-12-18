/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { ActionIcon, Box, Button, Group, Paper, SegmentedControl, Select, Stack, Text } from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import type { IDataFilterGroup } from '@tpfwb/shared';
import { TextInputWithMentions } from '../field-components/TextInputWithMentions';
import {
    FORM_LIST_LIMITS,
    countConditions,
    emptyGroup,
    groupDepth,
    isGroup,
    isListOperator,
    isObject,
    isRangeOperator,
    isValuelessOperator,
    newCondition,
    operatorOptions,
    removeItem,
    replaceItem,
    textOf,
    valueTexts,
    withField,
    withOperator,
    type TJsonObject,
} from '../field-components/form-list/form-list-editor.utils';

/** One column the filter may name. */
export interface IDataColumnOption {
    value: string;
    label: string;
    type: string;
}

/** One interpolation variable the value inputs offer after `{{`. */
export interface IVariableOption {
    value: string;
    label: string;
}

interface IDataFilterBuilderProps {
    value: IDataFilterGroup | null;
    onChange: (value: IDataFilterGroup | null) => void;
    columns: IDataColumnOption[];
    dataVariables?: IVariableOption[];
}

const FILTER_LIMITS = {
    conditions: FORM_LIST_LIMITS.fixedFilterConditions,
    depth: FORM_LIST_LIMITS.fixedFilterDepth,
};

function asGroup(value: IDataFilterGroup | null): TJsonObject {
    if (value === null) {
        return emptyGroup();
    }
    return { mode: value.mode, children: value.children };
}

function toFilter(group: TJsonObject): IDataFilterGroup | null {
    const children = Array.isArray(group.children) ? group.children : [];
    if (children.length === 0) {
        return null;
    }
    return {
        mode: textOf(group.mode) === 'or' ? 'or' : 'and',
        children: children as IDataFilterGroup['children'],
    };
}

function variablesRecord(options: IVariableOption[] | undefined): Record<string, string> | undefined {
    if (options === undefined || options.length === 0) {
        return undefined;
    }
    const record: Record<string, string> = {};
    for (const option of options) {
        record[option.value] = option.label;
    }
    return record;
}

function typeOfColumn(columns: IDataColumnOption[], column: string): string {
    return columns.find((option) => option.value === column)?.type ?? 'text';
}

function fieldIdOf(label: string, slot: number): number {
    let hash = slot;
    for (let index = 0; index < label.length; index += 1) {
        hash = (hash * 31 + label.charCodeAt(index)) >>> 0;
    }
    return (hash % 100000) + 1;
}

/** Structured filter group of a `data_config` entry. Emits a group object, or null when empty. */
export function DataFilterBuilder({ value, onChange, columns, dataVariables }: IDataFilterBuilderProps) {
    const group = asGroup(value);
    const variables = variablesRecord(dataVariables);
    const total = countConditions(group);

    return (
        <Stack gap="xs">
            {total === 0 && (
                <Text size="sm" c="dimmed">
                    No condition: every matching record of the table is read.
                </Text>
            )}
            <FilterGroupEditor
                group={group}
                columns={columns}
                depth={1}
                total={total}
                label="Filter"
                dataVariables={variables}
                onChange={(next) => onChange(toFilter(next))}
            />
        </Stack>
    );
}

interface IFilterGroupEditorProps {
    group: TJsonObject;
    columns: IDataColumnOption[];
    depth: number;
    total: number;
    label: string;
    dataVariables?: Record<string, string>;
    onChange: (group: TJsonObject) => void;
    onRemove?: () => void;
}

function FilterGroupEditor({ group, columns, depth, total, label, dataVariables, onChange, onRemove }: IFilterGroupEditorProps) {
    const children = (Array.isArray(group.children) ? group.children : []).filter(isObject);
    const mode = textOf(group.mode) === 'or' ? 'or' : 'and';
    const firstColumn = columns[0];
    const canAddCondition = firstColumn !== undefined && total < FILTER_LIMITS.conditions;
    const canAddGroup = depth < FILTER_LIMITS.depth && total < FILTER_LIMITS.conditions;
    const setChildren = (next: TJsonObject[]) => onChange({ ...group, children: next });

    return (
        <Paper withBorder p="xs" radius="sm" role="group" aria-label={label}>
            <Stack gap="xs">
                <Group justify="space-between" gap="xs" wrap="nowrap">
                    <SegmentedControl
                        size="xs"
                        aria-label={`${label}: records must match`}
                        value={mode}
                        onChange={(next) => onChange({ ...group, mode: next })}
                        data={[
                            { value: 'and', label: 'All of' },
                            { value: 'or', label: 'Any of' },
                        ]}
                    />
                    {onRemove !== undefined && (
                        <ActionIcon size="sm" variant="subtle" color="red" aria-label={`Remove ${label}`} onClick={onRemove}>
                            <IconTrash size={14} />
                        </ActionIcon>
                    )}
                </Group>

                {children.map((child, index) =>
                    isGroup(child) ? (
                        <Box key={index} ml="sm">
                            <FilterGroupEditor
                                group={child}
                                columns={columns}
                                depth={depth + 1}
                                total={total}
                                label={`${label}, group ${index + 1}`}
                                dataVariables={dataVariables}
                                onChange={(next) => setChildren(replaceItem(children, index, next))}
                                onRemove={() => setChildren(removeItem(children, index))}
                            />
                        </Box>
                    ) : (
                        <ConditionRow
                            key={index}
                            condition={child}
                            columns={columns}
                            label={`${label}, condition ${index + 1}`}
                            dataVariables={dataVariables}
                            onChange={(next) => setChildren(replaceItem(children, index, next))}
                            onRemove={() => setChildren(removeItem(children, index))}
                        />
                    ),
                )}

                <Group gap="xs">
                    <Button
                        size="compact-xs"
                        variant="light"
                        leftSection={<IconPlus size={12} />}
                        disabled={!canAddCondition}
                        onClick={() => {
                            if (firstColumn !== undefined) {
                                setChildren([...children, newCondition(firstColumn.value, firstColumn.type)]);
                            }
                        }}
                    >
                        Condition
                    </Button>
                    {depth < FILTER_LIMITS.depth && (
                        <Button
                            size="compact-xs"
                            variant="subtle"
                            leftSection={<IconPlus size={12} />}
                            disabled={!canAddGroup}
                            onClick={() => setChildren([...children, emptyGroup()])}
                        >
                            Group
                        </Button>
                    )}
                    {total >= FILTER_LIMITS.conditions && (
                        <Text size="xs" c="dimmed">
                            At most {FILTER_LIMITS.conditions} conditions.
                        </Text>
                    )}
                    {groupDepth(group) > FILTER_LIMITS.depth && (
                        <Text size="xs" c="dimmed">
                            At most {FILTER_LIMITS.depth} group levels.
                        </Text>
                    )}
                </Group>
            </Stack>
        </Paper>
    );
}

interface IConditionRowProps {
    condition: TJsonObject;
    columns: IDataColumnOption[];
    label: string;
    dataVariables?: Record<string, string>;
    onChange: (condition: TJsonObject) => void;
    onRemove: () => void;
}

function ConditionRow({ condition, columns, label, dataVariables, onChange, onRemove }: IConditionRowProps) {
    const column = textOf(condition.column);
    const operator = textOf(condition.operator) || 'eq';
    const type = typeOfColumn(columns, column);
    const fields = columns.some((option) => option.value === column) || column === ''
        ? columns
        : [...columns, { value: column, label: `${column} (not in the table)`, type: 'text' }];
    const values = valueTexts(condition);

    return (
        <Stack gap={6}>
            <Group gap="xs" align="flex-end" wrap="nowrap">
                <Select
                    label="Field"
                    size="xs"
                    style={{ flex: 1 }}
                    data={fields.map((option) => ({ value: option.value, label: option.label }))}
                    value={column === '' ? null : column}
                    onChange={(next) => next !== null && onChange(withField(condition, next, typeOfColumn(columns, next)))}
                    searchable
                    allowDeselect={false}
                    aria-label={`${label}: field`}
                />
                <ActionIcon size="sm" variant="subtle" color="red" aria-label={`Remove ${label}`} onClick={onRemove} mb={4}>
                    <IconTrash size={14} />
                </ActionIcon>
            </Group>
            <Select
                size="xs"
                data={operatorOptions(type)}
                value={operatorOptions(type).some((option) => option.value === operator) ? operator : null}
                onChange={(next) => next !== null && onChange(withOperator(condition, next))}
                allowDeselect={false}
                aria-label={`${label}: operator`}
            />
            <ConditionValue
                operator={operator}
                values={values}
                label={`${label}: value`}
                dataVariables={dataVariables}
                onChange={(next) => onChange({ ...condition, value: next })}
            />
        </Stack>
    );
}

interface IConditionValueProps {
    operator: string;
    values: string[];
    label: string;
    dataVariables?: Record<string, string>;
    onChange: (value: string | string[]) => void;
}

function ConditionValue({ operator, values, label, dataVariables, onChange }: IConditionValueProps) {
    if (isValuelessOperator(operator)) {
        return null;
    }

    if (isRangeOperator(operator)) {
        return (
            <Group gap="xs" grow>
                <TextInputWithMentions
                    fieldId={fieldIdOf(label, 1)}
                    value={values[0] ?? ''}
                    onChange={(next) => onChange([next, values[1] ?? ''])}
                    placeholder="From"
                    dataVariables={dataVariables}
                />
                <TextInputWithMentions
                    fieldId={fieldIdOf(label, 2)}
                    value={values[1] ?? ''}
                    onChange={(next) => onChange([values[0] ?? '', next])}
                    placeholder="To"
                    dataVariables={dataVariables}
                />
            </Group>
        );
    }

    if (isListOperator(operator)) {
        return (
            <TextInputWithMentions
                fieldId={fieldIdOf(label, 3)}
                value={values.filter((entry) => entry !== '').join(', ')}
                onChange={(next) => onChange(next.split(',').map((entry) => entry.trim()).filter((entry) => entry !== ''))}
                placeholder="Values, comma separated, or {{variable}}"
                dataVariables={dataVariables}
            />
        );
    }

    return (
        <TextInputWithMentions
            fieldId={fieldIdOf(label, 4)}
            value={values[0] ?? ''}
            onChange={onChange}
            placeholder="Value or {{variable}}"
            dataVariables={dataVariables}
        />
    );
}
