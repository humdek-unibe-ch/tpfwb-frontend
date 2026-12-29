/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import {
  Box,
  Title,
  Text,
  Stack,
  Alert,
  Loader,
} from '@mantine/core';
import { 
  IconInfoCircle,
  IconAlertCircle
} from '@tabler/icons-react';
import { AdminShell } from '../../../components/cms/admin-shell/AdminShell';
import { PageEditor } from '../../../components/cms/pages/page-editor/PageEditor';
import { readOpenItem } from '../../../components/cms/pages/page-editor/open-item';
import { ConfigurationPageEditor } from '../../../components/cms/pages/configuration-page-editor/ConfigurationPageEditor';
import { useAdminPages, type IPageHierarchy } from '../../../../hooks/useAdminPages';
import { isMarkedDeleted } from '../../../../utils/deleted.utils';
import { DeletedPagePanel } from '../../../components/cms/pages/deleted-page-panel/DeletedPagePanel';
import { useSelectedAdminPage } from '../../../../hooks/useSelectedAdminPage';
import { useSyncDocumentMetadata } from '../../../../hooks/useSyncDocumentMetadata';

import { PageRightsProvider } from '../../../components/cms/pages/page-rights/PageRightsContext';

const ADMIN_TAB_SUFFIX = 'Pages · Admin · TPF Workbench';

/**
 * Utility function to flatten a hierarchical pages array into a flat array
 */
function _flattenPages(pages: IPageHierarchy[]): IPageHierarchy[] {
  const flattened: IPageHierarchy[] = [];

  function flatten(pageList: IPageHierarchy[]) {
    pageList.forEach(page => {
      flattened.push(page);
      if (page.children && page.children.length > 0) {
        flatten(page.children);
      }
    });
  }

  flatten(pages);
  return flattened;
}

function AdminPagesContent() {
  const pathname = usePathname();
  const { configurationPages, error } = useAdminPages();

  // The address, not the route's params: the editor changes it without the router (`PageEditor`).
  const { keyword, open } = useMemo(() => readOpenItem(pathname), [pathname]);

  // Subscribe only to the currently selected page. Unlike `useAdminPages`,
  // this hook uses `select` to narrow the cache to one `IAdminPage`, so
  // unrelated page mutations don't re-render this tree while the user is
  // typing in the inspector.
  const {
    page: selectedPage,
    isLoading: isPageLoading,
  } = useSelectedAdminPage(keyword);

  // Reflect the selected page in the browser tab. When no page is selected
  // we leave the title alone so the server-rendered fallback from
  // `/admin/pages/layout.tsx` ("Pages · Admin · TPF Workbench") keeps showing.
  const tabTitle = keyword ? `${keyword} · ${ADMIN_TAB_SUFFIX}` : null;
  useSyncDocumentMetadata(tabTitle, null);

  const isConfigurationPage = useMemo(() => {
    if (!selectedPage || !configurationPages) return false;
    return configurationPages.some(cp => cp.id_pages === selectedPage.id_pages);
  }, [selectedPage, configurationPages]);

  const pageDeleted = selectedPage ? isMarkedDeleted(selectedPage) : false;
  const pageId = selectedPage && !pageDeleted ? selectedPage.id_pages : undefined;
  
  // Render main content
  const renderMainContent = () => {
    // Show loading when no keyword is selected
    if (!keyword) {
      return (
        <Stack align="center" py="xl">
          <IconInfoCircle size="3rem" color="var(--mantine-color-gray-5)" />
          <Title order={1} size="h3" c="dimmed">Select a Page</Title>
          <Text c="dimmed" ta="center">
            Choose a page from the navigation to start editing its content and sections.
          </Text>
        </Stack>
      );
    }

    // Until the live list and, for holders of the delete right, the deleted one are read, a page is not "not found".
    if (isPageLoading && !selectedPage) {
      return (
        <Stack align="center" py="xl">
          <Loader size="lg" />
          <Text size="lg" c="dimmed">Loading page data...</Text>
        </Stack>
      );
    }

    if (error) {
      return (
        <Alert 
          icon={<IconAlertCircle size="1rem" />} 
          title="Error loading page data" 
          color="red"
          variant="light"
        >
          Failed to load page information. Please try again.
        </Alert>
      );
    }

    if (!selectedPage) {
      return (
        <Alert 
          icon={<IconAlertCircle size="1rem" />} 
          title="Page not found" 
          color="orange"
          variant="light"
        >
          No page found with keyword: {keyword}
        </Alert>
      );
    }

    if (isMarkedDeleted(selectedPage)) {
      return <DeletedPagePanel page={selectedPage} />;
    }

    // Show configuration page editor if it's a config page
    if (isConfigurationPage) {
      return <ConfigurationPageEditor page={selectedPage} />;
    }

    // Another page starts afresh: its own folds, ticks, search and preview.
    return <PageEditor key={selectedPage.id_pages} page={selectedPage} open={open} />;
  };

  // The editor reads what the caller may do with this page from PageRightsProvider.
  return (
    <AdminShell fullHeightMain>
      <PageRightsProvider pageId={pageId}>
        <Box h="100%" data-admin-page-editor>
          {renderMainContent()}
        </Box>
      </PageRightsProvider>
    </AdminShell>
  );
}

export default function AdminPagesPage() {
  return <AdminPagesContent />;
}
