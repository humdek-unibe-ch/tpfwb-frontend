/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import { Button, Checkbox, Group, Stack, Table, Text, TextInput } from '@mantine/core';
import type { IActivitySetupPage } from '../../../../shared';

interface IActivityPagesTableProps {
    pages: IActivitySetupPage[];
    selectedIds: number[];
    onChange: (ids: number[]) => void;
    readOnly?: boolean;
}

export function ActivityPagesTable({
    pages,
    selectedIds,
    onChange,
    readOnly = false,
}: IActivityPagesTableProps) {
    const [search, setSearch] = useState('');
    const selected = useMemo(() => new Set(selectedIds), [selectedIds]);

    const shown = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (q === '') return pages;
        return pages.filter(
            (p) => p.keyword.toLowerCase().includes(q) || p.title.toLowerCase().includes(q),
        );
    }, [pages, search]);

    const toggle = (id: number, checked: boolean) => {
        if (readOnly) return;
        const next = new Set(selected);
        if (checked) next.add(id);
        else next.delete(id);
        onChange([...next]);
    };

    const tickShown = () => {
        if (readOnly) return;
        const next = new Set(selected);
        for (const p of shown) next.add(p.id);
        onChange([...next]);
    };

    const untickShown = () => {
        if (readOnly) return;
        const shownIds = new Set(shown.map((p) => p.id));
        onChange(selectedIds.filter((id) => !shownIds.has(id)));
    };

    return (
        <Stack gap="sm">
            <Group justify="space-between" align="flex-end" wrap="wrap">
                <TextInput
                    label="Search pages"
                    placeholder="Keyword or title"
                    value={search}
                    onChange={(e) => setSearch(e.currentTarget.value)}
                    style={{ minWidth: 240, flex: 1 }}
                />
                {!readOnly && (
                    <Group gap="xs">
                        <Button size="xs" variant="light" onClick={tickShown} disabled={shown.length === 0}>
                            Tick all shown
                        </Button>
                        <Button size="xs" variant="default" onClick={untickShown} disabled={shown.length === 0}>
                            Untick all shown
                        </Button>
                    </Group>
                )}
            </Group>
            <Text size="sm" c="dimmed">{selectedIds.length} page(s) ticked</Text>
            <Table highlightOnHover verticalSpacing="xs">
                <Table.Thead>
                    <Table.Tr>
                        <Table.Th w={40} />
                        <Table.Th>Keyword</Table.Th>
                        <Table.Th>Title</Table.Th>
                    </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                    {shown.map((page) => (
                        <Table.Tr key={page.id}>
                            <Table.Td>
                                <Checkbox
                                    checked={selected.has(page.id)}
                                    onChange={(e) => toggle(page.id, e.currentTarget.checked)}
                                    disabled={readOnly}
                                    aria-label={`Track ${page.keyword}`}
                                />
                            </Table.Td>
                            <Table.Td>
                                <Text size="sm" ff="monospace">{page.keyword}</Text>
                            </Table.Td>
                            <Table.Td>
                                <Text size="sm">{page.title}</Text>
                            </Table.Td>
                        </Table.Tr>
                    ))}
                    {shown.length === 0 && (
                        <Table.Tr>
                            <Table.Td colSpan={3}>
                                <Text size="sm" c="dimmed">No pages match the search.</Text>
                            </Table.Td>
                        </Table.Tr>
                    )}
                </Table.Tbody>
            </Table>
        </Stack>
    );
}
