/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
    Alert,
    Button,
    Checkbox,
    Group,
    LoadingOverlay,
    NumberInput,
    Radio,
    Stack,
    Text,
    Title,
} from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { PageHeader } from '../../shared/common/PageHeader';
import { useAuthUser } from '../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../types/auth/jwt-payload.types';
import { getApiErrorText } from '../../../../utils/mutation-error-handler';
import type {
    IActivitySettings,
    TActivityAudience,
    TActivityPagesMode,
    TActivityPersonalChoice,
} from '../../../../shared';
import { useActivitySettings, useSaveActivitySettings } from '../../../../hooks/useActivitySettings';
import { ActivityPagesTable } from './ActivityPagesTable';
import { HistoryActionIcon, RevisionHistoryModal } from '../../shared/history';
import { REACT_QUERY_CONFIG } from '../../../../config/react-query.config';

type TDraft = Omit<IActivitySettings, 'pages'>;

function toDraft(settings: IActivitySettings): TDraft {
    return {
        activity_enabled: settings.activity_enabled,
        activity_track_page_time: settings.activity_track_page_time,
        activity_track_clicks: settings.activity_track_clicks,
        activity_audience: settings.activity_audience,
        activity_personal_choice: settings.activity_personal_choice,
        activity_pages_mode: settings.activity_pages_mode,
        activity_pages: [...settings.activity_pages],
        activity_retention_days: settings.activity_retention_days,
    };
}

export function ActivitySetupPage() {
    const { permissionChecker } = useAuthUser();
    const canRead = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_ACTIVITY_READ) ?? false;
    const canUpdate = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_ACTIVITY_UPDATE) ?? false;
    const { data, isLoading, error } = useActivitySettings();
    const save = useSaveActivitySettings();
    const queryClient = useQueryClient();
    const [draft, setDraft] = useState<TDraft | null>(null);
    const [draftSource, setDraftSource] = useState<IActivitySettings | null>(null);
    const [historyOpen, setHistoryOpen] = useState(false);

    // Adjust local draft when the server settings load or refresh (React "adjusting state during render").
    if (data && data !== draftSource) {
        setDraftSource(data);
        setDraft(toDraft(data));
    }

    const readOnly = !canUpdate;
    const pages = data?.pages ?? [];

    const patch = <K extends keyof TDraft>(key: K, value: TDraft[K]) => {
        if (readOnly || !draft) return;
        setDraft({ ...draft, [key]: value });
    };

    const handleSave = async () => {
        if (!draft || readOnly) return;
        try {
            await save.mutateAsync(draft);
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.REVISION_HISTORY_ALL });
            notifications.show({ color: 'green', message: 'Activity settings saved' });
        } catch (err) {
            notifications.show({
                color: 'red',
                message: getApiErrorText(err) ?? 'Could not save activity settings',
            });
        }
    };

    if (error) {
        return <Text c="red">{error instanceof Error ? error.message : 'Failed to load settings'}</Text>;
    }

    return (
        <Stack gap="lg" style={{ position: 'relative' }}>
            <LoadingOverlay visible={isLoading || !draft} />
            <PageHeader
                title="Participant activity"
                subtitle="What is recorded when participants use the site and the app."
            >
                {canRead && (
                    <HistoryActionIcon itemLabel="activity settings" onOpen={() => setHistoryOpen(true)} />
                )}
                {canUpdate && (
                    <Button onClick={() => void handleSave()} loading={save.isPending} disabled={!draft}>
                        Save
                    </Button>
                )}
            </PageHeader>

            <Alert
                color="red"
                icon={<IconAlertTriangle />}
                title="Set this up before your study starts"
                withCloseButton={false}
            >
                Nothing is recorded before tracking is on, and only for the pages, clicks and people you choose here.
                Activity that was not recorded cannot be recovered later.
            </Alert>

            {draft && (
                <Stack gap="xl">
                    <Stack gap="xs">
                        <Title order={4}>On / off</Title>
                        <Checkbox
                            label="Record participant activity"
                            checked={draft.activity_enabled}
                            onChange={(e) => patch('activity_enabled', e.currentTarget.checked)}
                            disabled={readOnly}
                        />
                    </Stack>

                    <Stack gap="xs">
                        <Title order={4}>Record</Title>
                        <Checkbox
                            label="Time on pages"
                            checked={draft.activity_track_page_time}
                            onChange={(e) => patch('activity_track_page_time', e.currentTarget.checked)}
                            disabled={readOnly}
                        />
                        <Checkbox
                            label="Clicks on marked sections"
                            checked={draft.activity_track_clicks}
                            onChange={(e) => patch('activity_track_clicks', e.currentTarget.checked)}
                            disabled={readOnly}
                        />
                    </Stack>

                    <Stack gap="xs">
                        <Title order={4}>Who</Title>
                        <Radio.Group
                            value={draft.activity_audience}
                            onChange={(v) => patch('activity_audience', v as TActivityAudience)}
                            readOnly={readOnly}
                        >
                            <Stack gap="xs">
                                <Radio value="all_users" label="All signed-in users" disabled={readOnly} />
                                <Radio
                                    value="tracked_groups"
                                    label='Members of groups marked "Track activity"'
                                    disabled={readOnly}
                                />
                            </Stack>
                        </Radio.Group>
                    </Stack>

                    <Stack gap="xs">
                        <Title order={4}>Personal choice</Title>
                        <Radio.Group
                            value={draft.activity_personal_choice}
                            onChange={(v) => patch('activity_personal_choice', v as TActivityPersonalChoice)}
                            readOnly={readOnly}
                        >
                            <Stack gap="xs">
                                <Radio value="none" label="Always on for them (no switch)" disabled={readOnly} />
                                <Radio value="opt_in" label="They switch it on (opt-in)" disabled={readOnly} />
                                <Radio value="opt_out" label="They switch it off (opt-out)" disabled={readOnly} />
                            </Stack>
                        </Radio.Group>
                    </Stack>

                    <Stack gap="xs">
                        <Title order={4}>Keep data for</Title>
                        <NumberInput
                            label="Days (0 = forever)"
                            value={draft.activity_retention_days}
                            onChange={(v) => patch('activity_retention_days', typeof v === 'number' ? v : 0)}
                            min={0}
                            disabled={readOnly}
                            style={{ maxWidth: 200 }}
                        />
                    </Stack>

                    <Stack gap="xs">
                        <Title order={4}>Pages</Title>
                        <Radio.Group
                            value={draft.activity_pages_mode}
                            onChange={(v) => patch('activity_pages_mode', v as TActivityPagesMode)}
                            readOnly={readOnly}
                        >
                            <Stack gap="xs">
                                <Radio
                                    value="all_except"
                                    label="All pages except the ones ticked"
                                    disabled={readOnly}
                                />
                                <Radio value="only_selected" label="Only the ticked pages" disabled={readOnly} />
                            </Stack>
                        </Radio.Group>
                        <ActivityPagesTable
                            pages={pages}
                            selectedIds={draft.activity_pages}
                            onChange={(ids) => patch('activity_pages', ids)}
                            readOnly={readOnly}
                        />
                    </Stack>

                    {canUpdate && (
                        <Group justify="flex-end">
                            <Button onClick={() => void handleSave()} loading={save.isPending}>
                                Save
                            </Button>
                        </Group>
                    )}
                </Stack>
            )}
            {canRead && (
                <RevisionHistoryModal
                    opened={historyOpen}
                    onClose={() => setHistoryOpen(false)}
                    kind="activity_settings"
                    itemId={null}
                    title="History · activity settings"
                />
            )}
        </Stack>
    );
}
