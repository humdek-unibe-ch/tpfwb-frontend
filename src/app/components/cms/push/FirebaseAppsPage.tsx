/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import {
    ActionIcon,
    Button,
    Center,
    Group,
    LoadingOverlay,
    Stack,
    Table,
    Text,
    Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconEdit, IconPlus, IconTrash } from '@tabler/icons-react';
import { PageHeader } from '../../shared/common/PageHeader';
import { EmptyState } from '../../shared/common/EmptyState';
import {
    ShowDeletedSwitch,
    DeletedBadge,
    DELETED_ROW_STYLE,
    RestoreActionIcon,
} from '../shared/deleted-items';
import { HistoryActionIcon, RevisionHistoryModal } from '../../shared/history';
import { adminTableClasses as tableStyles } from '../shared/admin-table';
import { useAuthUser } from '../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../types/auth/jwt-payload.types';
import { getApiErrorText } from '../../../../utils/mutation-error-handler';
import type { IFirebaseApp } from '../../../../shared';
import {
    useCreateFirebaseApp,
    useDeleteFirebaseApp,
    useFirebaseApps,
    useRestoreFirebaseApp,
    useUpdateFirebaseApp,
} from '../../../../hooks/useFirebaseApps';
import { FirebaseAppFormModal, type IFirebaseAppFormValues } from './FirebaseAppFormModal';

type TListedApp = IFirebaseApp & { deleted_at?: string | null };

function keyHintDisplay(hint: string | null | undefined): string {
    if (!hint) return '—';
    return `…${hint}`;
}

export function FirebaseAppsPage() {
    const { permissionChecker } = useAuthUser();
    const canUpdate = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PUSH_UPDATE) ?? false;
    const canRead = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PUSH_READ) ?? false;

    const { data: liveApps = [], isLoading, error } = useFirebaseApps();
    const createApp = useCreateFirebaseApp();
    const updateApp = useUpdateFirebaseApp();
    const deleteApp = useDeleteFirebaseApp();
    const restoreApp = useRestoreFirebaseApp();

    const [showDeleted, setShowDeleted] = useState(false);
    /** Soft-deleted in this session (backend list is live-only). */
    const [sessionDeleted, setSessionDeleted] = useState<TListedApp[]>([]);
    const [form, setForm] = useState<{ opened: boolean; mode: 'create' | 'edit'; app?: IFirebaseApp }>({
        opened: false,
        mode: 'create',
    });
    const [historyOf, setHistoryOf] = useState<IFirebaseApp | null>(null);

    const rows = useMemo(() => {
        if (showDeleted) {
            return sessionDeleted;
        }
        return liveApps as TListedApp[];
    }, [liveApps, sessionDeleted, showDeleted]);

    const handleSubmit = async (values: IFirebaseAppFormValues) => {
        try {
            if (form.mode === 'create') {
                await createApp.mutateAsync({
                    app_id: values.app_id,
                    label: values.label,
                    service_account: values.service_account,
                });
                notifications.show({ color: 'green', message: 'Push app added' });
            } else if (form.app) {
                const body: { label?: string; service_account?: string } = { label: values.label };
                if (values.service_account !== '') {
                    body.service_account = values.service_account;
                }
                await updateApp.mutateAsync({ id: form.app.id, body });
                notifications.show({ color: 'green', message: 'Push app updated' });
            }
            setForm({ opened: false, mode: 'create' });
        } catch (err) {
            notifications.show({ color: 'red', message: getApiErrorText(err) ?? 'Could not save the push app' });
        }
    };

    const handleDelete = async (app: IFirebaseApp) => {
        try {
            await deleteApp.mutateAsync(app.id);
            setSessionDeleted((prev) => [
                ...prev.filter((a) => a.id !== app.id),
                { ...app, deleted_at: new Date().toISOString() },
            ]);
            notifications.show({ color: 'green', message: 'Push app deleted' });
        } catch (err) {
            notifications.show({ color: 'red', message: getApiErrorText(err) ?? 'Could not delete the push app' });
        }
    };

    const handleRestore = async (app: TListedApp) => {
        try {
            await restoreApp.mutateAsync(app.id);
            setSessionDeleted((prev) => prev.filter((a) => a.id !== app.id));
            setShowDeleted(false);
            notifications.show({ color: 'green', message: 'Push app restored' });
        } catch (err) {
            notifications.show({ color: 'red', message: getApiErrorText(err) ?? 'Could not restore the push app' });
        }
    };

    if (!canRead) {
        return <Text c="dimmed">You do not have permission to see push apps.</Text>;
    }

    return (
        <Stack gap="md">
            <PageHeader
                title="Push apps"
                subtitle="Firebase service-account keys used to send push to each app."
            >
                <Group gap="sm">
                    {(canUpdate || sessionDeleted.length > 0) && (
                    <ShowDeletedSwitch
                        layout="inline"
                        itemsLabel="apps"
                        checked={showDeleted}
                        onChange={setShowDeleted}
                    />
                    )}
                    {canUpdate && !showDeleted && (
                        <Button
                            leftSection={<IconPlus size={16} />}
                            onClick={() => setForm({ opened: true, mode: 'create' })}
                        >
                            Add app
                        </Button>
                    )}
                </Group>
            </PageHeader>

            <div className={tableStyles.tableWrapper} style={{ position: 'relative' }}>
                <LoadingOverlay visible={isLoading} />
                {error ? (
                    <Center h={160}>
                        <Text c="red">{error instanceof Error ? error.message : 'Failed to load push apps'}</Text>
                    </Center>
                ) : rows.length === 0 ? (
                    <EmptyState
                        title={showDeleted ? 'No deleted apps in this session' : 'No push apps yet'}
                        description={
                            showDeleted
                                ? 'Deleted apps appear here until you leave this page (the list API is live-only).'
                                : canUpdate
                                    ? 'Add a Firebase app with its service-account key.'
                                    : undefined
                        }
                    />
                ) : (
                    <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>App id</Table.Th>
                                <Table.Th>Label</Table.Th>
                                <Table.Th>Firebase project</Table.Th>
                                <Table.Th>Key</Table.Th>
                                <Table.Th>Updated</Table.Th>
                                <Table.Th w={140}>Actions</Table.Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {rows.map((app) => {
                                const deleted = Boolean(app.deleted_at);
                                return (
                                    <Table.Tr key={app.id} style={deleted ? DELETED_ROW_STYLE : undefined}>
                                        <Table.Td>
                                            <Text size="sm" fw={500}>{app.app_id}</Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs">
                                                <Text size="sm">{app.label}</Text>
                                                {deleted && <DeletedBadge deletedAt={app.deleted_at} />}
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text size="sm">{app.project_id}</Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text size="sm" ff="monospace">{keyHintDisplay(app.key_hint)}</Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text size="sm">{app.updated_at}</Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap={4} wrap="nowrap">
                                                {canRead && !deleted && (
                                                    <HistoryActionIcon
                                                        itemLabel={app.label}
                                                        onOpen={() => setHistoryOf(app)}
                                                    />
                                                )}
                                                {canUpdate && !deleted && (
                                                    <>
                                                        <Tooltip label="Edit">
                                                            <ActionIcon
                                                                variant="subtle"
                                                                aria-label={`Edit ${app.label}`}
                                                                onClick={() => setForm({ opened: true, mode: 'edit', app })}
                                                            >
                                                                <IconEdit size={16} />
                                                            </ActionIcon>
                                                        </Tooltip>
                                                        <Tooltip label="Delete">
                                                            <ActionIcon
                                                                variant="subtle"
                                                                color="red"
                                                                aria-label={`Delete ${app.label}`}
                                                                onClick={() => void handleDelete(app)}
                                                            >
                                                                <IconTrash size={16} />
                                                            </ActionIcon>
                                                        </Tooltip>
                                                    </>
                                                )}
                                                {canUpdate && deleted && (
                                                    <RestoreActionIcon
                                                        itemLabel="push app"
                                                        onRestore={() => void handleRestore(app)}
                                                    />
                                                )}
                                            </Group>
                                        </Table.Td>
                                    </Table.Tr>
                                );
                            })}
                        </Table.Tbody>
                    </Table>
                )}
            </div>

            {canUpdate && (
                <FirebaseAppFormModal
                    opened={form.opened}
                    mode={form.mode}
                    app={form.app}
                    saving={createApp.isPending || updateApp.isPending}
                    onClose={() => setForm({ opened: false, mode: 'create' })}
                    onSubmit={(values) => void handleSubmit(values)}
                />
            )}

            <RevisionHistoryModal
                opened={historyOf !== null}
                onClose={() => setHistoryOf(null)}
                kind="firebase_app"
                itemId={historyOf?.id ?? null}
                title={historyOf ? `History · ${historyOf.label}` : 'History'}
            />
        </Stack>
    );
}
