/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { usePageVersions } from '../../../../../hooks/usePageVersions';
import { useUnpublishedChanges } from '../../../../../hooks/useUnpublishedChanges';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import { formatAdminDateTime } from '../../../../../utils/date-time.utils';
import type { TPageState } from './editor.types';

/** Whether visitors see the latest state of the page, and since when. Unknown (null) without the right to read versions. */
export function usePageState(pageId: number) {
    const { permissionChecker } = useAuthUser();
    const mayRead = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_VERSION_READ) ?? false;
    const { data: versionsData } = usePageVersions(mayRead ? pageId : null);
    const { data: changes } = useUnpublishedChanges(mayRead ? pageId : null);

    const versions = versionsData?.versions ?? [];
    const publishedId = versionsData?.current_published_version_id ?? null;
    const published = versions.find((version) => version.id === publishedId);
    let state: TPageState | null = null;
    if (versionsData && publishedId === null) state = 'never';
    else if (versionsData && changes) state = changes.has_unpublished_changes ? 'changed' : 'published';

    return {
        state,
        lastPublished: published ? formatAdminDateTime(published.published_at ?? published.created_at) : null,
        versions,
        publishedId,
    };
}
