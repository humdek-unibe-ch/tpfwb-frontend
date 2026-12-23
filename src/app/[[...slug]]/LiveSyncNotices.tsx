/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert } from '@mantine/core';
import { IconAlertCircle, IconInfoCircle } from '@tabler/icons-react';
import { useSystemText } from '../../hooks/useSystemText';

/** The notices of a live page, resolved through system texts. */
export function liveSyncNoticeText(t: ReturnType<typeof useSystemText>) {
    return {
        lostTitle: t('web.live_sync_notices.page_changed'),
        lost: `${t('web.live_sync_notices.no_longer_have_access')} ${t('web.live_sync_notices.open_stays_until_go')}`,
        vanishedTitle: t('web.live_sync_notices.form_was_changed'),
        vanished: `${t('web.live_sync_notices.form_were_filling_was')} ${t('web.live_sync_notices.page_was_not_saved')}`,
    };
}

interface ILiveSyncNoticesProps {
    /** The server no longer lets this person open the page they are on (404, 403 or 401 on a live refetch). */
    lost: boolean;
    /** A form the person typed into is gone from the page. */
    vanishedForm: boolean;
    onDismissVanishedForm: () => void;
}

/**
 * Banners above a live page (decision "Banner, no kick-out"): the page stays on screen, the server
 * refuses the next write as it always does. Nothing is hidden or redirected by the client.
 */
export function LiveSyncNotices({ lost, vanishedForm, onDismissVanishedForm }: ILiveSyncNoticesProps) {
    const t = useSystemText();
    const notice = liveSyncNoticeText(t);
    if (!lost && !vanishedForm) {
        return null;
    }
    return (
        <>
            {lost && (
                <Alert
                    icon={<IconAlertCircle size={16} />}
                    title={notice.lostTitle}
                    color="yellow"
                    mb="md"
                    role="alert"
                    data-testid="page-lost-notice"
                >
                    {notice.lost}
                </Alert>
            )}
            {vanishedForm && (
                <Alert
                    icon={<IconInfoCircle size={16} />}
                    title={notice.vanishedTitle}
                    color="yellow"
                    mb="md"
                    role="alert"
                    withCloseButton
                    onClose={onDismissVanishedForm}
                    data-testid="form-vanished-notice"
                >
                    {notice.vanished}
                </Alert>
            )}
        </>
    );
}
