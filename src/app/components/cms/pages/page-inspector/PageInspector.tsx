/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import React, { useCallback, useEffect, useImperativeHandle, useMemo } from 'react';
import { Alert, Box, Group, Stack, Text } from '@mantine/core';
import { IconFileSettings } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { PAGE_ACCESS_TYPES } from '../../../../../constants/lookups.constants';
import { useUpdatePageMutation } from '../../../../../hooks/mutations/useUpdatePageMutation';
import {
    useDeleteVersionMutation,
    useRestoreFromVersionMutation,
} from '../../../../../hooks/mutations/usePageVersionMutations';
import { useAdminPages } from '../../../../../hooks/useAdminPages';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { useInterpolationVariables } from '../../../../../hooks/useInterpolationVariables';
import { useLookupsByType } from '../../../../../hooks/useLookups';
import { usePageFields } from '../../../../../hooks/usePageDetails';
import { usePageVersions } from '../../../../../hooks/usePageVersions';
import { INSPECTOR_TYPES } from '../../../../../store/inspectorStore';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import type { IUpdatePageRequest } from '../../../../../types/requests/admin/update-page.types';
import type { IAdminPage } from '../../../../../types/responses/admin/admin.types';
import { initializeFieldFormValues, processAllFields } from '../../../../../utils/field-processing.utils';
import { isPageUnsaved, pageValues, usePageFormStore } from '../../../../store/pageFormStore';
import { PublishingPanel } from '../../page-versions';
import { countMatchingFields, matchesFieldQuery } from '../../shared/inspector-search';
import { PageAccessHistoryButton } from '../page-access-history/PageAccessHistoryButton';
import type { IPageFacts } from '../page-editor/editor.types';
import { editorLanguages } from '../page-editor/editorLanguages';
import { LanguageSwitch } from '../page-editor/LanguageSwitch';
import { platformWords, seenByWords } from '../page-editor/PageFacts';
import { SettingsFrame } from '../page-editor/SettingsFrame';
import { SettingsGroup } from '../page-editor/SettingsGroup';
import type { ISettingsProps } from '../page-editor/settings.types';
import { ReadOnlyFieldset, lockPauseLabel, usePageEditRights } from '../page-rights/PageRightsContext';
import { SettingsBars } from '../section-inspector/SectionInspector';
import { PageContentField } from './page-field-connectors';
import {
    PageAccessTypeGroup,
    PageAdditionalProperties,
    PageBasicInfoFields,
    PageNavigationHints,
    PageNavigationMembership,
    PageSettings,
} from './page-field-groups';
import { PageRoutesPanel } from './PageRoutesPanel';
import styles from './PageInspector.module.css';
import {
    collectPageSearchableFields,
    matchesPagePropertyGroup,
    pageFieldToSearchable,
    PAGE_INFORMATION_META,
    PAGE_ROUTES_META,
    PAGE_VERSIONS_META,
} from './pageInspectorSearch';

interface IPageInspectorProps extends ISettingsProps {
    page: IAdminPage;
    facts: IPageFacts;
    lastPublished: string | null;
    sectionCount: number;
}

/** The settings of the page itself (approved with D437): its head, and its fields in groups. */
export const PageInspector = React.memo(function PageInspector({
    ref, page, facts, lastPublished, sectionCount, languages, language, onLanguage, onBack,
}: IPageInspectorProps) {
    const pageId = page.id_pages;
    const queryClient = useQueryClient();
    const load = usePageFormStore((state) => state.load);
    const isLoaded = usePageFormStore((state) => state.pageId === pageId);
    const isUnsaved = usePageFormStore(isPageUnsaved);
    const { canUpdate, showsEdit } = usePageEditRights();

    const { data: pageFieldsData, error: fieldsError } = usePageFields(pageId);
    // While the next page is read the query still holds the last one.
    const pageData = pageFieldsData?.page.id === pageId ? pageFieldsData : undefined;
    // Only the mail configuration interpolates page fields; the server answers an empty catalogue for every other page.
    const { data: dataVariables } = useInterpolationVariables('page', pageId);

    // What the person typed and did not save stays, also when the draft is read again after a refused write (C8).
    useEffect(() => {
        if (!pageData || languages.length === 0) return;
        const details = pageData.page;
        load(pageId, {
            keyword: page.keyword,
            url: details.url || '',
            headless: details.headless || false,
            openAccess: details.openAccess || false,
            pageAccessType: details.pageAccessType?.lookupCode || '',
            surface: details.surface === 'cms' ? 'cms' : 'public',
            routes: pageData.routes ?? [],
            fields: initializeFieldFormValues(pageData.fields, languages),
        });
    }, [page.keyword, pageId, pageData, languages, load]);

    const fields = useMemo(() => pageData?.fields ?? [], [pageData?.fields]);

    const updatePageMutation = useUpdatePageMutation({
        onSuccess: (_updatedPage, savedId) => {
            for (const queryKey of [
                REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_PAGES,
                REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_FIELDS(savedId),
                REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_SECTIONS(savedId),
                REACT_QUERY_CONFIG.QUERY_KEYS.UNPUBLISHED_CHANGES(savedId),
                REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_BY_KEYWORD_ALL,
                REACT_QUERY_CONFIG.QUERY_KEYS.FRONTEND_PAGES_ALL,
            ]) void queryClient.invalidateQueries({ queryKey });
        },
    });

    const handleSave = useCallback(async (): Promise<boolean> => {
        const form = usePageFormStore.getState();
        if (form.pageId !== pageId) return false;
        const values = pageValues(form);
        const updateData: IUpdatePageRequest = {
            pageData: {
                url: values.url,
                headless: values.headless,
                openAccess: values.openAccess,
                pageAccessTypeCode: values.pageAccessType,
                surface: values.surface,
                routes: values.routes,
            },
            fields: processAllFields({ fields, formValues: values.fields, languages }).fieldEntries,
        };
        try {
            await updatePageMutation.mutateAsync({ pageId, updateData });
            usePageFormStore.getState().markSaved(values);
            return true;
        } catch {
            // The mutation says why.
            return false;
        }
    }, [fields, languages, pageId, updatePageMutation]);

    useImperativeHandle(ref, () => ({ save: handleSave }), [handleSave]);

    if (fieldsError) {
        return <Alert color="red" m="md" title="The settings of this page could not be loaded">{fieldsError.message}</Alert>;
    }
    if (!pageData || !isLoaded) return <SettingsBars />;

    return (
        <SettingsFrame
            icon={<IconFileSettings size={16} />}
            name="Page settings"
            isUnsaved={isUnsaved}
            isSaving={updatePageMutation.isPending}
            canEdit={showsEdit}
            onSave={() => void handleSave()}
            onBack={onBack}
            menu={[]}
            language={languages.length > 1 && fields.some((field) => field.translatable) && (
                <LanguageSwitch languages={editorLanguages(languages)} value={language.id} onChange={onLanguage} />
            )}
        >
            {(query) => (
                <PageFieldGroups
                    page={page}
                    facts={facts}
                    lastPublished={lastPublished}
                    sectionCount={sectionCount}
                    fields={fields}
                    language={language}
                    dataVariables={dataVariables}
                    query={query}
                    readOnly={!canUpdate}
                />
            )}
        </SettingsFrame>
    );
});

interface IPageFieldGroupsProps extends Pick<IPageInspectorProps, 'page' | 'facts' | 'lastPublished' | 'sectionCount' | 'language'> {
    fields: NonNullable<ReturnType<typeof usePageFields>['data']>['fields'];
    dataVariables?: Record<string, string>;
    query: string;
    readOnly: boolean;
}

function PageFieldGroups({
    page, facts, lastPublished, sectionCount, fields, language, dataVariables, query, readOnly,
}: IPageFieldGroupsProps) {
    const pageId = page.id_pages;
    const routes = usePageFormStore((state) => state.routes);
    const setRoutes = usePageFormStore((state) => state.setRoutes);
    const pageAccessTypes = useLookupsByType(PAGE_ACCESS_TYPES);
    const { pages: adminPages } = useAdminPages();
    const { permissionChecker } = useAuthUser();
    const canReadVersions = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_VERSION_READ) ?? false;

    const contentFields = fields.filter((field) => field.translatable);
    const propertyFields = fields.filter((field) => !field.translatable);
    const isSearching = query.trim() !== '';
    const fits = (field: (typeof fields)[number]) => matchesFieldQuery(pageFieldToSearchable(field), query);
    const shows = (group: Parameters<typeof matchesPagePropertyGroup>[0]) => matchesPagePropertyGroup(group, query, propertyFields);
    const isPropertyShown = (['basic', 'access', 'navigation', 'settings', 'additional', 'hints'] as const).some(shows);

    const catalogue = collectPageSearchableFields({
        contentFields, propertyFields, includeProperties: true, includeRoutes: true, includeConfiguration: false,
    }).concat(canReadVersions ? [PAGE_VERSIONS_META, PAGE_INFORMATION_META] : [PAGE_INFORMATION_META]);
    if (isSearching && countMatchingFields(catalogue, query) === 0) {
        return <Text size="sm" c="dimmed" m="md" role="status">No field found</Text>;
    }

    const group = { inspectorType: INSPECTOR_TYPES.PAGE, isSearching };
    const information: [string, string][] = [
        ['Keyword', page.keyword],
        ['ID', String(pageId)],
        ['Address', facts.address],
        ['Seen by', facts.isOpen || facts.seenBy.length === 0 ? seenByWords(facts) : facts.seenBy.join(', ')],
        ['Runs on', platformWords(facts.platforms)],
        ['Last published', lastPublished ?? 'never'],
        ['Sections', String(sectionCount)],
    ];
    const kinds = [
        ...(page.is_system ? ['System page'] : []),
        ...(page.id_parent_page !== null ? ['Child page'] : []),
        ...(page.is_headless ? ['Headless'] : []),
    ];

    return (
        <>
            {(!isSearching || contentFields.some(fits)) && (
                <SettingsGroup {...group} name="content" title="Content" isOpenAtFirst>
                    <ReadOnlyFieldset readOnly={readOnly}>
                        <Stack gap="md">
                            {contentFields.map((field) => (
                                <Box key={`${field.id}-${language.id}`} hidden={!fits(field)}>
                                    <PageContentField
                                        field={field}
                                        languageId={language.id}
                                        locale={language.locale}
                                        className={styles.fullWidthLabel}
                                        dataVariables={dataVariables}
                                        disabled={readOnly}
                                    />
                                </Box>
                            ))}
                            {contentFields.length === 0 && <Text size="sm" c="dimmed">This page has no texts of its own.</Text>}
                        </Stack>
                    </ReadOnlyFieldset>
                </SettingsGroup>
            )}

            {isPropertyShown && (
                <SettingsGroup {...group} name="properties" title="Properties">
                    <ReadOnlyFieldset readOnly={readOnly}>
                        <Stack gap="md">
                            {shows('basic') && <PageBasicInfoFields />}
                            {shows('access') && <PageAccessTypeGroup options={pageAccessTypes} />}
                            {shows('navigation') && <PageNavigationMembership pageId={pageId} />}
                            {shows('settings') && <PageSettings />}
                            {shows('additional') && (
                                <PageAdditionalProperties fields={isSearching ? propertyFields.filter(fits) : propertyFields} />
                            )}
                            {shows('hints') && <PageNavigationHints page={page} adminPages={adminPages} />}
                        </Stack>
                    </ReadOnlyFieldset>
                    {/* Outside the fieldset: a person who may only read may look at the history. */}
                    {shows('access') && (
                        <Group justify="flex-end"><PageAccessHistoryButton pageId={pageId} keyword={page.keyword} /></Group>
                    )}
                </SettingsGroup>
            )}

            {matchesFieldQuery(PAGE_ROUTES_META, query) && (
                <SettingsGroup {...group} name="routes" title="Routes">
                    <ReadOnlyFieldset readOnly={readOnly}><PageRoutesPanel routes={routes} onChange={setRoutes} /></ReadOnlyFieldset>
                </SettingsGroup>
            )}

            {canReadVersions && matchesFieldQuery(PAGE_VERSIONS_META, query) && (
                <SettingsGroup {...group} name="version-history" title="Version history">
                    <PageVersions pageId={pageId} />
                </SettingsGroup>
            )}

            {matchesFieldQuery(PAGE_INFORMATION_META, query) && (
                <SettingsGroup {...group} name="information" title="Information">
                    <Stack gap={4}>
                        {information.map(([word, value]) => <Text key={word} size="sm">{`${word}: ${value}`}</Text>)}
                        {kinds.length > 0 && <Text size="sm">{`Kind: ${kinds.join(', ')}`}</Text>}
                    </Stack>
                </SettingsGroup>
            )}
        </>
    );
}

/** The versions of the page: look, compare, restore, hide. Publishing stands in the title row. */
function PageVersions({ pageId }: { pageId: number }) {
    const { data: versionsData, isLoading, error } = usePageVersions(pageId);
    const { data: pageFieldsData } = usePageFields(pageId);
    const deleteVersion = useDeleteVersionMutation();
    const restoreVersion = useRestoreFromVersionMutation();
    const { canUpdate, lock } = usePageEditRights();
    const { permissionChecker } = useAuthUser();
    // The lock only pauses hiding a version, so the control stays visible while someone else holds it.
    const allowDeleteVersions = pageFieldsData?.rights?.can_update === true
        && (permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_VERSION_DELETE) ?? false);

    return (
        <PublishingPanel
            pageId={pageId}
            versions={versionsData?.versions ?? []}
            currentPublishedVersionId={versionsData?.current_published_version_id ?? null}
            isLoading={isLoading}
            error={error}
            onDelete={(versionId) => deleteVersion.mutate({ pageId, versionId })}
            onRestore={canUpdate ? (versionId) => restoreVersion.mutate({ pageId, versionId }) : undefined}
            canDeleteVersions={allowDeleteVersions && canUpdate}
            allowDeleteVersions={allowDeleteVersions}
            lockPausedLabel={lockPauseLabel(lock)}
            isDeleting={deleteVersion.isPending}
            isRestoring={restoreVersion.isPending}
        />
    );
}
