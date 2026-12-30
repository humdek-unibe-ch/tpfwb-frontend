/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { HydrationBoundary } from '@tanstack/react-query';
import type { SearchParams } from 'nuqs/server';
import { AdminPageContainer } from '../../components/shared/common/AdminPageContainer';
import { UsersPage } from '../../components/cms/users/users-page/UsersPage';
import { AdminShell } from '../../components/cms/admin-shell/AdminShell';
import { preloadUsers } from '../../_lib/admin-preload';
import { requireAdminPermission } from '../../_lib/admin-guard';
import { PERMISSIONS } from '../../../types/auth/jwt-payload.types';

export const metadata = { title: 'Users' };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdminPermission(PERMISSIONS.ADMIN_USER_READ);
  return (
    <HydrationBoundary state={await preloadUsers(await searchParams)}>
      <AdminShell>
        <AdminPageContainer>
          <UsersPage />
        </AdminPageContainer>
      </AdminShell>
    </HydrationBoundary>
  );
}
