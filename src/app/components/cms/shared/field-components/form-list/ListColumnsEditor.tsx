/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Button, Checkbox, Group, Select, Stack, Switch, Text } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import type { IFormListSource } from '../../../../../../types/responses/admin/admin.types';
import { FieldLabelWithTooltip } from '../../../ui/field-label-with-tooltip/FieldLabelWithTooltip';
import { FormListItemFrame } from './FormListItemFrame';
import { FormListJsonShell } from './FormListJsonShell';
import {
    FORM_LIST_COLUMN_FORMATS,
    FORM_LIST_LIMITS,
    addAllColumns,
    defaultFormatFor,
    fieldOptions,
    flagOf,
    hasEntryDateColumn,
    labelOfField,
    moveItem,
    parseObjectList,
    removeItem,
    replaceItem,
    stringifyList,
    textOf,
    toggleEntryDateColumn,
    typeOfField,
    withKey,
    type TJsonObject,
} from './form-list-editor.utils';
import { useFormListSource } from './FormListSourceContext';
import { StructureTextInput } from '../../text-entry/StructureTextInput';

interface IEditorProps {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
}

/**
 * The columns of a list: which fields of the table are shown, under which header,
 * in which order, and which of them visitors can sort and search by.
 */
export function ListColumnsEditor({ value, onChange, disabled = false }: IEditorProps) {
    const source = useFormListSource();

    return (
        <FormListJsonShell
            value={value}
            onChange={onChange}
            disabled={disabled}
            parse={parseObjectList}
            hasSource={source !== null}
            noun="columns"
            render={(items) => <ColumnRows items={items} source={source} disabled={disabled} onItems={(next) => onChange(stringifyList(next))} />}
        />
    );
}

interface IColumnRowsProps {
    items: TJsonObject[];
    source: IFormListSource | null;
    disabled: boolean;
    onItems: (items: TJsonObject[]) => void;
}

function ColumnRows({ items, source, disabled, onItems }: IColumnRowsProps) {
    const used = items.map((item) => textOf(item.field));
    const fields = fieldOptions(source, 'column');
    const free = fields.filter((option) => !used.includes(option.value));
    const addPlaceholder = fields.length === 0 ? 'No fields to pick from yet' : free.length === 0 ? 'Every field is a column' : 'Add a column…';
    const atLimit = items.length >= FORM_LIST_LIMITS.columns;
    const [skippedLabels, setSkippedLabels] = useState<string[]>([]);

    const addColumn = (field: string) => {
        const type = typeOfField(source, field);
        const format = defaultFormatFor(type, field);
        setSkippedLabels([]);
        onItems([...items, withKey(withKey({ field }, 'sortable', true), 'format', format === 'text' ? '' : format)]);
    };

    const addAll = () => {
        const result = addAllColumns(items, source);
        setSkippedLabels(result.skippedLabels);
        onItems(result.items);
    };

    return (
        <Stack gap="xs">
            <Switch
                size="sm"
                label={
                    <FieldLabelWithTooltip
                        label="Show entry date"
                        tooltip="Adds a column with the date the entry was made. You can rename and move it like any other column."
                    />
                }
                checked={hasEntryDateColumn(items)}
                onChange={(event) => {
                    setSkippedLabels([]);
                    onItems(toggleEntryDateColumn(items, event.currentTarget.checked));
                }}
                disabled={disabled}
            />

            {items.length === 0 && (
                <Text size="sm" c="dimmed">
                    No columns: an own-entries list then shows every field of the table; a list of other people&apos;s records needs columns.
                </Text>
            )}

            {items.map((item, index) => {
                const field = textOf(item.field);
                const type = typeOfField(source, field);
                const isRowField = source?.row_fields.some((row) => row.field === field) ?? false;
                const title = `Column ${field === '' ? index + 1 : labelOfField(source, field)}`;
                const options = fieldOptions(source, 'column', [field]).filter((option) => option.value === field || !used.includes(option.value));
                const format = textOf(item.format) || 'text';

                return (
                    <FormListItemFrame
                        key={index}
                        title={title}
                        index={index}
                        count={items.length}
                        disabled={disabled}
                        onMove={(from, to) => onItems(moveItem(items, from, to))}
                        onRemove={() => onItems(removeItem(items, index))}
                    >
                        <Group grow align="flex-start" gap="xs">
                            <Select
                                label="Field"
                                size="xs"
                                data={options.map((option) => ({ value: option.value, label: option.label }))}
                                value={field === '' ? null : field}
                                onChange={(next) => {
                                    if (next === null) {
                                        return;
                                    }
                                    const nextType = typeOfField(source, next);
                                    let updated = withKey(item, 'field', next);
                                    const nextFormat = defaultFormatFor(nextType, next);
                                    updated = withKey(updated, 'format', nextFormat === 'text' ? '' : nextFormat);
                                    if (source?.row_fields.some((row) => row.field === next)) {
                                        updated = withKey(updated, 'searchable', false);
                                    }
                                    onItems(replaceItem(items, index, updated));
                                }}
                                searchable
                                allowDeselect={false}
                                disabled={disabled}
                            />
                            <Select
                                label="Shown as"
                                size="xs"
                                data={FORM_LIST_COLUMN_FORMATS.map((entry) => ({ value: entry.value, label: entry.label }))}
                                value={format}
                                onChange={(next) => onItems(replaceItem(items, index, withKey(item, 'format', next === null || next === 'text' ? '' : next)))}
                                allowDeselect={false}
                                disabled={disabled}
                            />
                        </Group>
                        {field !== '' && (
                            <StructureTextInput
                                fieldName="list_columns"
                                slot={{ itemId: field, childId: null, part: null }}
                                title="Header"
                                help={`Empty: visitors see "${labelOfField(source, field)}"`}
                                disabled={disabled}
                            />
                        )}
                        <Group gap="md">
                            <Checkbox
                                size="xs"
                                label="Visitors can sort by it"
                                checked={flagOf(item.sortable)}
                                onChange={(event) => onItems(replaceItem(items, index, withKey(item, 'sortable', event.currentTarget.checked)))}
                                disabled={disabled}
                            />
                            <Checkbox
                                size="xs"
                                label="Search looks in it"
                                checked={flagOf(item.searchable)}
                                onChange={(event) => onItems(replaceItem(items, index, withKey(item, 'searchable', event.currentTarget.checked)))}
                                disabled={disabled || isRowField || type === 'boolean'}
                            />
                        </Group>
                    </FormListItemFrame>
                );
            })}

            <Group gap="xs">
                <Select
                    size="xs"
                    placeholder={addPlaceholder}
                    aria-label="Add a column"
                    data={free.map((option) => ({ value: option.value, label: option.label }))}
                    value={null}
                    onChange={(next) => {
                        if (next !== null) {
                            addColumn(next);
                        }
                    }}
                    searchable
                    disabled={disabled || atLimit || free.length === 0}
                    style={{ flex: 1 }}
                />
                <Button
                    size="xs"
                    variant="light"
                    leftSection={<IconPlus size={14} />}
                    onClick={addAll}
                    disabled={disabled || atLimit || free.length === 0}
                >
                    Add all fields
                </Button>
            </Group>
            {skippedLabels.length > 0 && (
                <Text size="xs" c="orange">
                    A list shows at most {FORM_LIST_LIMITS.columns} columns. Not added: {skippedLabels.join(', ')}
                </Text>
            )}
            {atLimit && skippedLabels.length === 0 && (
                <Text size="xs" c="dimmed">
                    A list shows at most {FORM_LIST_LIMITS.columns} columns.
                </Text>
            )}
        </Stack>
    );
}
