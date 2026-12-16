/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import {
    ActionIcon,
    Alert,
    Button,
    Group,
    Paper,
    Select,
    Stack,
    Text,
    TextInput,
} from '@mantine/core';
import {
    IconArrowDown,
    IconArrowUp,
    IconCopy,
    IconPlus,
    IconTrash,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import {
    parseLoopTable,
    serializeLoopTable,
    type ILoopColumn,
    type ILoopTable,
} from '@tpfwb/shared';
import { itemTextKey } from '../../../../store/sectionFormStore';

export interface ILoopEditorLanguage {
    id: number;
    language: string;
    locale?: string;
}

interface ILoopTableEditorProps {
    value: string;
    texts: Record<string, Record<number, string>>;
    /** The columns the server has stored: their names are fixed (D204). */
    savedColumnKeys: readonly string[];
    language: ILoopEditorLanguage;
    defaultLanguage: ILoopEditorLanguage | null;
    onChange: (value: string) => void;
    onTextsChange: (texts: Record<string, Record<number, string>>) => void;
    disabled?: boolean;
}

const RESERVED_COLUMN_KEYS = new Set(['route', 'system', 'globals', 'record_id']);
const COLUMN_KEY_PATTERN = /^[a-z][a-z0-9_]*$/;

function emptyTable(): ILoopTable {
    return { columns: [], rows: [] };
}

function newRowId(): string {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let suffix = '';
    for (let index = 0; index < 8; index += 1) {
        suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return `r${suffix}`;
}

export function cellTextKey(rowId: string, column: string): string {
    return itemTextKey(rowId, null, column);
}

function moveItem<T>(items: T[], from: number, to: number): T[] {
    if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
        return items;
    }
    const next = [...items];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
}

interface IColumnNameInputProps {
    name: string;
    label?: string;
    fixed: boolean;
    disabled: boolean;
    errorOf: (name: string) => string | undefined;
    onRename: (name: string) => void;
}

/** The name of a column. A new name is taken when the input is left and the name is allowed, never letter by letter. */
function ColumnNameInput({ name, label, fixed, disabled, errorOf, onRename }: IColumnNameInputProps): React.ReactElement {
    const [draft, setDraft] = useState(name);
    const [prevName, setPrevName] = useState(name);
    if (prevName !== name) {
        setPrevName(name);
        setDraft(name);
    }
    const error = errorOf(draft);

    return (
        <TextInput
            size="xs"
            label={label}
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onBlur={() => {
                if (!fixed && draft !== name && error === undefined) {
                    onRename(draft);
                }
            }}
            error={error}
            disabled={disabled || fixed}
            readOnly={fixed}
            style={{ flex: 1 }}
        />
    );
}

/**
 * Edits the `loop` property as a table of items: plain or translated columns.
 * Saved column names and row ids stay fixed (D204).
 */
export function LoopTableEditor({
    value,
    texts,
    savedColumnKeys,
    language,
    defaultLanguage,
    onChange,
    onTextsChange,
    disabled = false,
}: ILoopTableEditorProps): React.ReactElement {
    const parsed = useMemo(() => parseLoopTable(value) ?? emptyTable(), [value]);
    const [table, setTable] = useState<ILoopTable>(parsed);
    const [prevValue, setPrevValue] = useState(value);
    const [lastCommitted, setLastCommitted] = useState<string | null>(null);

    if (prevValue !== value) {
        setPrevValue(value);
        if (value !== lastCommitted) {
            setTable(parseLoopTable(value) ?? emptyTable());
        }
    }

    const commit = (next: ILoopTable, nextTexts: Record<string, Record<number, string>> = texts): void => {
        const written = serializeLoopTable(next);
        setTable(next);
        setLastCommitted(written);
        onChange(written);
        onTextsChange(nextTexts);
    };

    const columnNameError = (key: string, index: number): string | undefined => {
        if (!COLUMN_KEY_PATTERN.test(key)) {
            return 'Use a lowercase letter, then letters, digits or underscore.';
        }
        if (RESERVED_COLUMN_KEYS.has(key)) {
            return 'This name is reserved.';
        }
        if (table.columns.some((column, columnIndex) => columnIndex !== index && column.key === key)) {
            return 'Each column needs its own name.';
        }
        return undefined;
    };

    const addColumn = (): void => {
        let suffix = 1;
        let key = `column_${suffix}`;
        while (table.columns.some((column) => column.key === key)) {
            suffix += 1;
            key = `column_${suffix}`;
        }
        commit({
            ...table,
            columns: [...table.columns, { key, type: 'plain' }],
        });
    };

    /** A new name takes the values and the texts of the column with it. */
    const renameColumn = (index: number, key: string): void => {
        const previous = table.columns[index]?.key;
        if (previous === undefined) return;
        const nextTexts = { ...texts };
        const rows = table.rows.map((row) => {
            const fromKey = cellTextKey(row.id, previous);
            if (nextTexts[fromKey]) {
                nextTexts[cellTextKey(row.id, key)] = nextTexts[fromKey];
                delete nextTexts[fromKey];
            }
            const { [previous]: value, ...values } = row.values;
            return { ...row, values: value === undefined ? values : { ...values, [key]: value } };
        });
        commit(
            { columns: table.columns.map((entry, columnIndex) => (columnIndex === index ? { ...entry, key } : entry)), rows },
            nextTexts,
        );
    };

    const addRow = (): void => {
        commit({
            ...table,
            rows: [...table.rows, { id: newRowId(), values: {}, cells: [] }],
        });
    };

    const copyRow = (index: number): void => {
        const row = table.rows[index];
        if (!row) return;
        const id = newRowId();
        const nextTexts = { ...texts };
        for (const column of table.columns) {
            if (column.type !== 'text') continue;
            const fromKey = cellTextKey(row.id, column.key);
            const toKey = cellTextKey(id, column.key);
            if (texts[fromKey]) {
                nextTexts[toKey] = { ...texts[fromKey] };
            }
        }
        const values: Record<string, string> = {};
        for (const [key, cellValue] of Object.entries(row.values)) {
            values[key] = cellValue;
        }
        commit(
            {
                ...table,
                rows: [
                    ...table.rows.slice(0, index + 1),
                    { id, values, cells: row.cells.map((cell) => ({ ...cell })) },
                    ...table.rows.slice(index + 1),
                ],
            },
            nextTexts,
        );
    };

    const setColumnType = (index: number, type: ILoopColumn['type']): void => {
        const column = table.columns[index];
        if (!column || column.type === type) return;

        const apply = (): void => {
            const nextColumns = table.columns.map((entry, columnIndex) =>
                columnIndex === index ? { ...entry, type } : entry,
            );
            const nextTexts = { ...texts };
            const nextRows = table.rows.map((row) => {
                const values = { ...row.values };
                if (type === 'text') {
                    const plain = values[column.key] ?? '';
                    delete values[column.key];
                    if (defaultLanguage) {
                        const key = cellTextKey(row.id, column.key);
                        nextTexts[key] = {
                            ...(nextTexts[key] ?? {}),
                            [defaultLanguage.id]: plain,
                        };
                    }
                } else {
                    const key = cellTextKey(row.id, column.key);
                    const byLanguage = nextTexts[key] ?? {};
                    const fallback = defaultLanguage
                        ? (byLanguage[defaultLanguage.id] ?? '')
                        : '';
                    values[column.key] = fallback;
                    delete nextTexts[key];
                }
                return { ...row, values };
            });
            commit({ columns: nextColumns, rows: nextRows }, nextTexts);
        };

        if (type === 'plain' && defaultLanguage) {
            const otherLanguagesHaveText = table.rows.some((row) => {
                const byLanguage = texts[cellTextKey(row.id, column.key)] ?? {};
                return Object.entries(byLanguage).some(
                    ([languageId, text]) => Number(languageId) !== defaultLanguage.id && text.trim() !== '',
                );
            });
            if (otherLanguagesHaveText) {
                const confirmed = window.confirm(
                    'Other languages have text in this column. Changing to "Same in every language" keeps only the default language\'s text. Continue?',
                );
                if (!confirmed) {
                    return;
                }
            }
        }
        apply();
    };

    if (parseLoopTable(value) === null && value.trim() !== '') {
        return (
            <Alert color="yellow" title="Not a loop table">
                <Text size="sm">This value is not in the loop table shape. Fix it as JSON, or clear it to start again.</Text>
            </Alert>
        );
    }

    return (
        <Stack gap="md">
            <Text size="sm" c="dimmed">
                Write {'{{name}}'} in a section inside this loop to show the column name.
            </Text>

            <Group gap="xs" align="flex-end">
                <Text size="sm" fw={600}>Columns</Text>
                <Button size="xs" variant="light" leftSection={<IconPlus size={14} />} onClick={addColumn} disabled={disabled}>
                    Add column
                </Button>
            </Group>

            {table.columns.map((column, index) => {
                return (
                    <Group key={`col-${index}`} gap="xs" align="flex-start" wrap="nowrap">
                        <ColumnNameInput
                            name={column.key}
                            label={index === 0 ? 'Name' : undefined}
                            fixed={savedColumnKeys.includes(column.key)}
                            disabled={disabled}
                            errorOf={(name) => columnNameError(name, index)}
                            onRename={(name) => renameColumn(index, name)}
                        />
                        <Select
                            size="xs"
                            label={index === 0 ? 'Type' : undefined}
                            data={[
                                { value: 'plain', label: 'Same in every language' },
                                { value: 'text', label: 'Translated text' },
                            ]}
                            value={column.type}
                            onChange={(next) => {
                                if (next === 'plain' || next === 'text') {
                                    setColumnType(index, next);
                                }
                            }}
                            disabled={disabled}
                            style={{ flex: 1 }}
                        />
                        <ActionIcon
                            variant="subtle"
                            color="red"
                            aria-label={`Delete column ${column.key}`}
                            disabled={disabled}
                            onClick={() => {
                                const nextTexts = { ...texts };
                                for (const row of table.rows) {
                                    delete nextTexts[cellTextKey(row.id, column.key)];
                                }
                                commit(
                                    {
                                        columns: table.columns.filter((_, columnIndex) => columnIndex !== index),
                                        rows: table.rows.map((row) => {
                                            const values = { ...row.values };
                                            delete values[column.key];
                                            return { ...row, values };
                                        }),
                                    },
                                    nextTexts,
                                );
                            }}
                            mt={index === 0 ? 22 : 0}
                        >
                            <IconTrash size={16} />
                        </ActionIcon>
                    </Group>
                );
            })}

            <Group gap="xs" align="flex-end" mt="sm">
                <Text size="sm" fw={600}>Items</Text>
                <Button size="xs" variant="light" leftSection={<IconPlus size={14} />} onClick={addRow} disabled={disabled}>
                    Add item
                </Button>
            </Group>

            {table.rows.map((row, index) => (
                <Paper key={row.id} withBorder p="sm" radius="sm">
                    <Group justify="space-between" mb="xs">
                        <Text size="xs" c="dimmed">Item {index + 1}</Text>
                        <Group gap={4}>
                            <ActionIcon
                                variant="subtle"
                                aria-label={`Move item ${index + 1} up`}
                                disabled={disabled || index === 0}
                                onClick={() => commit({ ...table, rows: moveItem(table.rows, index, index - 1) })}
                            >
                                <IconArrowUp size={14} />
                            </ActionIcon>
                            <ActionIcon
                                variant="subtle"
                                aria-label={`Move item ${index + 1} down`}
                                disabled={disabled || index === table.rows.length - 1}
                                onClick={() => commit({ ...table, rows: moveItem(table.rows, index, index + 1) })}
                            >
                                <IconArrowDown size={14} />
                            </ActionIcon>
                            <ActionIcon
                                variant="subtle"
                                aria-label={`Copy item ${index + 1}`}
                                disabled={disabled}
                                onClick={() => copyRow(index)}
                            >
                                <IconCopy size={14} />
                            </ActionIcon>
                            <ActionIcon
                                variant="subtle"
                                color="red"
                                aria-label={`Delete item ${index + 1}`}
                                disabled={disabled}
                                onClick={() => {
                                    const nextTexts = { ...texts };
                                    for (const column of table.columns) {
                                        if (column.type === 'text') {
                                            delete nextTexts[cellTextKey(row.id, column.key)];
                                        }
                                    }
                                    commit(
                                        { ...table, rows: table.rows.filter((_, rowIndex) => rowIndex !== index) },
                                        nextTexts,
                                    );
                                }}
                            >
                                <IconTrash size={14} />
                            </ActionIcon>
                        </Group>
                    </Group>
                    <Stack gap="xs">
                        {table.columns.map((column) => {
                            if (column.type === 'plain') {
                                return (
                                    <TextInput
                                        key={`${row.id}-${column.key}`}
                                        size="xs"
                                        label={column.key}
                                        value={row.values[column.key] ?? ''}
                                        onChange={(event) => {
                                            const nextRows = table.rows.map((entry, rowIndex) => {
                                                if (rowIndex !== index) return entry;
                                                return {
                                                    ...entry,
                                                    values: {
                                                        ...entry.values,
                                                        [column.key]: event.currentTarget.value,
                                                    },
                                                };
                                            });
                                            commit({ ...table, rows: nextRows });
                                        }}
                                        disabled={disabled}
                                    />
                                );
                            }
                            const key = cellTextKey(row.id, column.key);
                            const byLanguage = texts[key] ?? {};
                            const current = byLanguage[language.id] ?? '';
                            const fallback = defaultLanguage
                                ? (byLanguage[defaultLanguage.id] ?? '')
                                : '';
                            const showFallback = current === '' && fallback !== '' && defaultLanguage?.id !== language.id;
                            return (
                                <TextInput
                                    key={`${row.id}-${column.key}-text`}
                                    size="xs"
                                    label={column.key}
                                    value={current}
                                    placeholder={showFallback ? fallback : undefined}
                                    styles={showFallback ? { input: { color: 'var(--mantine-color-dimmed)' } } : undefined}
                                    onChange={(event) => {
                                        onTextsChange({
                                            ...texts,
                                            [key]: {
                                                ...byLanguage,
                                                [language.id]: event.currentTarget.value,
                                            },
                                        });
                                    }}
                                    disabled={disabled}
                                />
                            );
                        })}
                    </Stack>
                </Paper>
            ))}
        </Stack>
    );
}
