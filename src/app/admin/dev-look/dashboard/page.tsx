/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { LoadingScreen } from '../../../components/shared/common/LoadingScreen';
import { AdminPageContainer } from '../../../components/shared/common/AdminPageContainer';
import { DashboardDemo } from '../../../components/cms/dev-look/dashboard/DashboardDemo';
import { AdminShell } from '../../../components/cms/admin-shell/AdminShell';
import { requireAdminAccessSSR } from '../../../_lib/admin-guard';

export const metadata = { title: 'Dashboard' };

export default async function AdminDashboardDemoPage() {
    if (process.env.NODE_ENV !== 'development') notFound();
    await requireAdminAccessSSR();
    return (
        <AdminShell>
            <Suspense fallback={<LoadingScreen />}>
                <AdminPageContainer>
                    <DashboardDemo today="2026-12-30" />
                </AdminPageContainer>
            </Suspense>
        </AdminShell>
    );
}
