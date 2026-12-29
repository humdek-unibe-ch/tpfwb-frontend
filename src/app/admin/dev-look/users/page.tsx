/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { LoadingScreen } from '../../../components/shared/common/LoadingScreen';
import { AdminPageContainer } from '../../../components/shared/common/AdminPageContainer';
import { UsersDemo } from '../../../components/cms/dev-look/users/UsersDemo';
import { AdminShell } from '../../../components/cms/admin-shell/AdminShell';
import { requireAdminPermission } from '../../../_lib/admin-guard';
import { PERMISSIONS } from '../../../../types/auth/jwt-payload.types';

export const metadata = { title: 'Users' };

export default async function AdminUsersDemoPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  await requireAdminPermission(PERMISSIONS.ADMIN_USER_READ);
  return (
    <AdminShell>
      <Suspense fallback={<LoadingScreen />}>
        <AdminPageContainer>
          <UsersDemo />
        </AdminPageContainer>
      </Suspense>
    </AdminShell>
  );
}
