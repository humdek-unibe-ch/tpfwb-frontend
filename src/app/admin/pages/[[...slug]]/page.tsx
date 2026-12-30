/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { HydrationBoundary } from '@tanstack/react-query';
import { readOpenItem } from '../../../components/cms/pages/page-editor/open-item';
import { ROUTES } from '../../../../config/routes.config';
import { preloadPageEditor } from '../../../_lib/admin-preload';
import { AdminPagesContent } from './AdminPagesContent';

/** The page editor with its page already read, so the first picture is the finished one (rule 12.10). */
export default async function AdminPagesPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug = [] } = await params;
  const { keyword, open } = readOpenItem([ROUTES.ADMIN_PAGES, ...slug].join('/'));
  return (
    <HydrationBoundary state={await preloadPageEditor(keyword, open)}>
      <AdminPagesContent />
    </HydrationBoundary>
  );
}
