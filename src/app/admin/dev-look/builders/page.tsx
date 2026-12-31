/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { notFound } from 'next/navigation';
import { AdminShell } from '../../../components/cms/admin-shell/AdminShell';
import { BuildersDemo } from '../../../components/cms/dev-look/builders/BuildersDemo';
import { requireAdminPermission } from '../../../_lib/admin-guard';
import { PERMISSIONS } from '../../../../types/auth/jwt-payload.types';

export const metadata = { title: 'Builders demo' };

/** The builders for condition and data source with made-up data, to click and judge. Development only (D403). */
export default async function BuildersDemoPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  await requireAdminPermission(PERMISSIONS.ADMIN_PAGE_READ);
  return (
    <AdminShell fullHeightMain>
      <BuildersDemo />
    </AdminShell>
  );
}
