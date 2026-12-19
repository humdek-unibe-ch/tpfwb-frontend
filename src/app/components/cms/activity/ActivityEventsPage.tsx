/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import {
    Button,
    Checkbox,
    Group,
    LoadingOverlay,
    Select,
    Stack,
    Table,
    Text,
    TextInput,
} from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { PageHeader } from '../../shared/common/PageHeader';
import { EmptyState } from '../../shared/common/EmptyState';
import { AdminDateTime } from '../shared/admin-date-time';
import { AdminActivityApi } from '../../../../api/admin/activity.api';
import { useActivityEvents } from '../../../../hooks/useActivitySettings';
import type { IAdminActivityEventsQuery, TActivityClientType, TActivityKind } from '../../../../shared';

const KIND_LABELS: Record<TActivityKind, string> = {
    page_view: 'Page view',
    click: 'Click',
};

const CLIENT_LABELS: Record<TActivityClientType, string> = {
    web: 'Web',
    mobile: 'Mobile',
};

function visibleTime(ms: number | null): string {
    if (ms === null) {
        return '—';
    }
    return `${(ms / 1000).toFixed(1)} s`;
}

export function ActivityEventsPage() {
    const [draft, setDraft] = useState<IAdminActivityEventsQuery>({
        page: 1,
        page_size: 50,
        include_test: 0,
    });
    const [applied, setApplied] = useState<IAdminActivityEventsQuery>(draft);
    const { data, isLoading, error } = useActivityEvents(applied);

    const exportHref = useMemo(() => AdminActivityApi.exportUrl(applied), [applied]);

    const events = data?.events ?? [];
    const total = data?.pagination.totalCount ?? 0;
    const page = data?.pagination.page ?? applied.page ?? 1;
    const totalPages = data?.pagination.totalPages ?? 1;

    return (
        <Stack gap="md" style={{ position: 'relative' }}>
            <LoadingOverlay visible={isLoading} />
            <PageHeader title="Activity log" subtitle="Page views and clicks recorded for participants.">
                <Button
                    component="a"
                    href={exportHref}
                    leftSection={<IconDownload size={16} />}
                    variant="light"
                >
                    Export CSV
                </Button>
            </PageHeader>

            <Group align="flex-end" wrap="wrap" gap="sm">
                <TextInput
                    label="User id"
                    value={draft.user_id != null ? String(draft.user_id) : ''}
                    onChange={(e) => {
                        const v = e.currentTarget.value.trim();
                        setDraft((d) => ({ ...d, user_id: v === '' ? undefined : Number(v) }));
                    }}
                    style={{ width: 120 }}
                />
                <TextInput
                    label="Group id"
                    value={draft.group_id != null ? String(draft.group_id) : ''}
                    onChange={(e) => {
                        const v = e.currentTarget.value.trim();
                        setDraft((d) => ({ ...d, group_id: v === '' ? undefined : Number(v) }));
                    }}
                    style={{ width: 120 }}
                />
                <TextInput
                    label="Page id"
                    value={draft.page_id != null ? String(draft.page_id) : ''}
                    onChange={(e) => {
                        const v = e.currentTarget.value.trim();
                        setDraft((d) => ({ ...d, page_id: v === '' ? undefined : Number(v) }));
                    }}
                    style={{ width: 120 }}
                />
                <Select
                    label="Kind"
                    clearable
                    data={[
                        { value: 'page_view', label: KIND_LABELS.page_view },
                        { value: 'click', label: KIND_LABELS.click },
                    ]}
                    value={draft.kind ?? null}
                    onChange={(v) => setDraft((d) => ({ ...d, kind: (v as TActivityKind | null) ?? undefined }))}
                    style={{ width: 140 }}
                />
                <Select
                    label="Client"
                    clearable
                    data={[
                        { value: 'web', label: CLIENT_LABELS.web },
                        { value: 'mobile', label: CLIENT_LABELS.mobile },
                    ]}
                    value={draft.client_type ?? null}
                    onChange={(v) =>
                        setDraft((d) => ({ ...d, client_type: (v as TActivityClientType | null) ?? undefined }))
                    }
                    style={{ width: 120 }}
                />
                <TextInput
                    label="From"
                    type="datetime-local"
                    value={draft.from?.slice(0, 16) ?? ''}
                    onChange={(e) => {
                        const v = e.currentTarget.value;
                        setDraft((d) => ({ ...d, from: v === '' ? undefined : new Date(v).toISOString() }));
                    }}
                />
                <TextInput
                    label="To"
                    type="datetime-local"
                    value={draft.to?.slice(0, 16) ?? ''}
                    onChange={(e) => {
                        const v = e.currentTarget.value;
                        setDraft((d) => ({ ...d, to: v === '' ? undefined : new Date(v).toISOString() }));
                    }}
                />
                <Checkbox
                    label="Include test users"
                    checked={draft.include_test === 1}
                    onChange={(e) =>
                        setDraft((d) => ({ ...d, include_test: e.currentTarget.checked ? 1 : 0 }))
                    }
                />
                <Button onClick={() => setApplied({ ...draft, page: 1 })}>Apply</Button>
            </Group>

            {error ? (
                <Text c="red">{error instanceof Error ? error.message : 'Failed to load events'}</Text>
            ) : events.length === 0 ? (
                <EmptyState title="No activity events" description="Try different filters or wait for participants." />
            ) : (
                <>
                    <Text size="sm" c="dimmed">{total === 1 ? '1 event' : `${total} events`}</Text>
                    <Table highlightOnHover verticalSpacing="sm">
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>User</Table.Th>
                                <Table.Th>Kind</Table.Th>
                                <Table.Th>Client</Table.Th>
                                <Table.Th>Page</Table.Th>
                                <Table.Th>Section</Table.Th>
                                <Table.Th>Started</Table.Th>
                                <Table.Th>Visible time</Table.Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {events.map((ev) => (
                                <Table.Tr key={ev.id}>
                                    <Table.Td>
                                        <Text size="sm">{`#${ev.user.id} ${ev.user.label}`}</Text>
                                        <Text size="xs" c="dimmed" ff="monospace">{ev.user.public_id}</Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm">{KIND_LABELS[ev.kind]}</Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm">{CLIENT_LABELS[ev.client_type]}</Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm">{`#${ev.page.id} ${ev.page.keyword}`}</Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm">{ev.section_id == null ? '—' : `#${ev.section_id}`}</Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <AdminDateTime value={ev.started_at} zoneless="utc" />
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm">{visibleTime(ev.visible_ms)}</Text>
                                    </Table.Td>
                                </Table.Tr>
                            ))}
                        </Table.Tbody>
                    </Table>
                    <Group>
                        <Button
                            variant="default"
                            disabled={!data?.pagination.hasPrevious}
                            onClick={() => setApplied((a) => ({ ...a, page: Math.max(1, (a.page ?? 1) - 1) }))}
                        >
                            Previous
                        </Button>
                        <Text size="sm">{`Page ${page} of ${totalPages}`}</Text>
                        <Button
                            variant="default"
                            disabled={!data?.pagination.hasNext}
                            onClick={() => setApplied((a) => ({ ...a, page: (a.page ?? 1) + 1 }))}
                        >
                            Next
                        </Button>
                    </Group>
                </>
            )}
        </Stack>
    );
}
