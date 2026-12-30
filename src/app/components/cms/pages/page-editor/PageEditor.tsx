/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Skeleton, Stack } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { exportPageSections } from '../../../../../api/admin/section.api';
import { ROUTES } from '../../../../../config/routes.config';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { usePageFields, usePageSections } from '../../../../../hooks/usePageDetails';
import { useCanViewMobilePreview } from '../../../../../hooks/usePermissionChecks';
import { useSectionOperations } from '../../../../../hooks/useSectionOperations';
import { useStyleGroups } from '../../../../../hooks/useStyleGroups';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { INSPECTOR_TYPES, setGroupFolded } from '../../../../../store/inspectorStore';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import type { IAdminPage } from '../../../../../types/responses/admin/admin.types';
import { downloadJsonFile, generateExportFilename } from '../../../../../utils/export-import.utils';
import { publicPageHref } from '../../../../../utils/public-page-href.utils';
import { toPagePlatform } from '../../../../../utils/style-platform.utils';
import { findStyleById, isStyleRelationshipValid } from '../../../../../utils/style-relationship.utils';
import { isPageUnsaved, usePageFormStore } from '../../../../store/pageFormStore';
import { isSectionUnsaved, useSectionFormStore } from '../../../../store/sectionFormStore';
import { CreatePageModal } from '../create-page/CreatePage';
import { PageInspector } from '../page-inspector/PageInspector';
import { lockPauseLabel, usePageEditRights } from '../page-rights/PageRightsContext';
import { AddSectionModal } from '../page-sections/add-section-modal/AddSectionModal';
import { SectionInspector, SettingsBars } from '../section-inspector/SectionInspector';
import { ComparePublishedDialog } from './ComparePublishedDialog';
import { DeletePageDialog } from './DeletePageDialog';
import type { IEditorRights, TOpenItem, TPlace } from './editor.types';
import {
    canPlace, findSection, parentsOf, placeLabel, placesFor, positionOf, rowsOf, searchSections, standsAt, startPlace, topMost,
} from './editor-tree';
import { EditorArrangement } from './EditorArrangement';
import { EditorTitleRow } from './EditorTitleRow';
import { findStored, toEditorSections, toPageFacts } from './fromServer';
import { openItemAddress } from './open-item';
import { PageEditorBanner } from './PageEditorBanner';
import { PagePreview } from './PagePreview';
import { PublishDialog } from './PublishDialog';
import { RemoveSectionsDialog } from './RemoveSectionsDialog';
import type { ISectionRowHandlers } from './SectionRow';
import { SectionBuilders } from './SectionBuilders';
import { SectionTree } from './SectionTree';
import type { ISettingsHandle } from './settings.types';
import { TreeBar } from './TreeBar';
import { UnsavedDialog } from './UnsavedDialog';
import { useLeaveGuard } from './useLeaveGuard';
import { usePageState } from './usePageState';
import { useSectionNames } from './useSectionNames';
import classes from './PageEditor.module.css';

interface IPageEditorProps {
    page: IAdminPage;
    /** What the address names: a section, the page itself, or nothing (only a phone stays there). */
    open: TOpenItem;
}

/** The width below which the admin has its phone frame. */
const PHONE = '(max-width: 47.99em)';

type TDialog =
    | { kind: 'add'; around: TOpenItem; start: TPlace }
    | { kind: 'remove'; ids: number[] }
    | { kind: 'condition' | 'data'; id: number }
    | { kind: 'publish' | 'compare' | 'child' | 'delete' };

/** The page editor (approved with D437): the tree at the left, the settings of the open item at the right. */
export function PageEditor({ page, open }: IPageEditorProps) {
    const pageId = page.id_pages;
    const { keyword } = page;
    const router = useRouter();
    const isPhone = useMediaQuery(PHONE) ?? false;

    // What the server says. While the next page is read the queries still hold the last one.
    const { data: sectionsData, error: sectionsError, isFetching, refetch } = usePageSections(pageId);
    const { data: fieldsData } = usePageFields(pageId);
    const stored = sectionsData?.page_id === pageId ? sectionsData.sections : undefined;
    const pageData = fieldsData?.page.id === pageId ? fieldsData : undefined;
    const names = useSectionNames(stored);
    const sections = useMemo(() => toEditorSections(stored ?? [], names), [stored, names]);
    const allSections = useMemo(() => rowsOf(sections, new Set()).map((row) => row.section), [sections]);
    const webHref = publicPageHref(pageData?.page.url ?? page.url, keyword, pageData?.routes);
    const facts = useMemo(() => toPageFacts(pageData, webHref), [pageData, webHref]);
    const { data: styleGroups } = useStyleGroups();
    const { state, lastPublished, versions, publishedId } = usePageState(pageId);

    // What the person may do.
    const { canUpdate: canEdit, showsEdit, allowPublish, allowDelete, lock } = usePageEditRights();
    const { permissionChecker } = useAuthUser();
    const canViewLivePreview = useCanViewMobilePreview();
    const holds = (permission: string) => permissionChecker?.hasPermission(permission) ?? false;
    const rights: IEditorRights = {
        canPublish: allowPublish,
        canDeletePage: allowDelete,
        canExport: holds(PERMISSIONS.ADMIN_PAGE_EXPORT),
        canCreatePage: !page.is_system && holds(PERMISSIONS.ADMIN_PAGE_CREATE),
        canReadVersions: holds(PERMISSIONS.ADMIN_PAGE_VERSION_READ),
        canCompare: holds(PERMISSIONS.ADMIN_PAGE_VERSION_COMPARE),
    };
    const lockReason = lock.phase === 'checking' ? 'Checking whether somebody else is editing' : lockPauseLabel(lock);

    // The language of the texts stays while one goes from section to section.
    const { languages, defaultLanguage } = usePublicLanguages();
    const [chosenLanguage, setChosenLanguage] = useState<number | null>(null);
    const language = languages.find(({ id }) => id === chosenLanguage) ?? defaultLanguage ?? languages[0];

    const [folded, setFolded] = useState<number[]>([]);
    const [ticked, setTicked] = useState<number[] | null>(null);
    const [query, setQuery] = useState('');
    const [matchIndex, setMatchIndex] = useState(0);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [dialog, setDialog] = useState<TDialog | null>(null);
    const closeDialog = () => setDialog(null);

    const unfold = (ids: number[]) => setFolded((now) => (now.some((id) => ids.includes(id)) ? now.filter((id) => !ids.includes(id)) : now));
    // What is open is seen: what stands around it unfolds, also when it was opened by its address.
    const [shown, setShown] = useState<{ open: TOpenItem; count: number }>({ open: null, count: 0 });
    if (shown.open !== open || shown.count !== allSections.length) {
        setShown({ open, count: allSections.length });
        if (typeof open === 'number') unfold(parentsOf(sections, open));
    }

    // Typed and not saved.
    const settingsRef = useRef<ISettingsHandle>(null);
    const hasSectionText = useSectionFormStore((form) => form.sectionId === open && isSectionUnsaved(form));
    const hasPageText = usePageFormStore((form) => open === 'page' && form.pageId === pageId && isPageUnsaved(form));
    const isUnsaved = canEdit && (hasSectionText || hasPageText);
    const { leave, waiting, stay } = useLeaveGuard(isUnsaved);
    const openSection = typeof open === 'number' ? findSection(sections, open) : null;

    const addressOf = useCallback((item: TOpenItem) => openItemAddress(keyword, item), [keyword]);
    // Not through the router: it would build the whole screen again for every address, and with it lose the preview,
    // the folds, the search and the edit lock. Next follows the browser's history for `usePathname`.
    const goTo = (item: TOpenItem) => window.history.pushState(null, '', addressOf(item));
    // The right side is never empty (D441): a page opens with its settings, also after the open section is gone. A phone
    // shows one area at a time and begins with the tree. The browser is asked, `isPhone` is not known in the first render.
    useEffect(() => {
        if (open !== null || window.matchMedia(PHONE).matches) return undefined;
        // Next follows the history only after its own effects ran, and on a page load those run after this one.
        const timer = window.setTimeout(() => window.history.replaceState(null, '', openItemAddress(keyword, 'page')));
        return () => window.clearTimeout(timer);
    }, [open, isPhone, keyword]);
    const openItem = (item: TOpenItem) => {
        if (item !== open) leave(() => goTo(item));
    };

    const answerLeave = async (answer: 'save' | 'discard' | 'stay') => {
        const go = waiting?.go;
        stay();
        if (answer === 'stay' || !go) return;
        if (answer === 'save' && !(await settingsRef.current?.save())) return;
        if (answer === 'discard') (open === 'page' ? usePageFormStore : useSectionFormStore).getState().discard();
        // After the next paint nothing is unsaved any more, so nobody asks a second time.
        window.setTimeout(go);
    };

    // Ctrl+S saves whatever is open and never publishes (D430); the browser's own dialog never opens.
    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        if (event.key.toLowerCase() !== 's' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
        const isTaken = event.defaultPrevented || document.querySelector('[aria-modal="true"]') !== null;
        event.preventDefault();
        if (!isTaken && isUnsaved) void settingsRef.current?.save();
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => handleKey(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);

    const operations = useSectionOperations({ pageId, showNotifications: true });
    /** The hooks tell what went wrong; here nothing more is to be done. */
    const run = (work: Promise<unknown>, after?: () => void) => {
        void work.then(() => after?.(), () => undefined);
    };

    const isAllowed = useCallback((id: number, parentId: number | null) => {
        const styleOf = (sectionId: number) => {
            const section = findSection(sections, sectionId);
            return section && styleGroups ? findStyleById(section.styleId, styleGroups) : null;
        };
        const child = styleOf(id);
        if (!child) return true;
        if (parentId === null) return !child.relationships || child.relationships.allowedParents.length === 0;
        const parent = styleOf(parentId);
        return parent === null || isStyleRelationshipValid(child, parent);
    }, [sections, styleGroups]);

    const move = (id: number, place: TPlace) => {
        if (!canEdit || !canPlace(sections, id, place) || standsAt(sections, id, place)) return;
        const { parentId, position } = positionOf(sections, place);
        const oldParentId = parentsOf(sections, id).at(-1) ?? null;
        const options = {
            specificPosition: position,
            oldParentPageId: oldParentId === null ? pageId : null,
            oldParentSectionId: oldParentId,
        };
        if (parentId !== null) unfold([parentId]);
        run(parentId === null
            ? operations.addSectionToPage([{ sectionId: id }], options)
            : operations.addSectionToSection(parentId, [{ sectionId: id }], options));
    };

    const remove = (ids: number[]) => {
        const [id] = ids;
        const parentId = parentsOf(sections, id).at(-1);
        const work = ids.length > 1
            ? operations.removeBulkSectionsFromPage(ids)
            : parentId === undefined ? operations.removeSectionFromPage(id) : operations.removeSectionFromSection(parentId, id);
        run(work, () => {
            closeDialog();
            setTicked(null);
            if (typeof open === 'number' && [open, ...parentsOf(sections, open)].some((gone) => ids.includes(gone))) {
                // What was typed in it goes with it, so nobody asks.
                useSectionFormStore.getState().discard();
                goTo(null);
            }
        });
    };

    /** A new section opens, unless something is typed and not saved. */
    const showNew = (id: number) => {
        if (!isUnsaved) goTo(id);
    };

    const matches = useMemo(() => searchSections(sections, query), [sections, query]);
    const shownIndex = Math.min(matchIndex, Math.max(0, matches.length - 1));
    const showMatch = (ids: number[], index: number) => {
        setMatchIndex(index);
        if (ids.length > 0) unfold(parentsOf(sections, ids[index]));
    };
    const search = (text: string) => {
        setQuery(text);
        showMatch(searchSections(sections, text), 0);
    };
    const step = (by: 1 | -1) => {
        if (matches.length > 0) showMatch(matches, (shownIndex + by + matches.length) % matches.length);
    };

    const withChildren = allSections.filter((section) => section.children.length > 0).map((section) => section.id);
    const isAllFolded = withChildren.length > 0 && withChildren.every((id) => folded.includes(id));
    /** Until the edit lock is ours the controls are there and wait. */
    const edit = (next: TDialog) => {
        if (canEdit) setDialog(next);
    };
    const openAdd = () => edit({ kind: 'add', around: open, start: startPlace(sections, open) });
    const handlers: ISectionRowHandlers = {
        onOpen: openItem,
        onFold: (id) => setFolded((now) => (now.includes(id) ? now.filter((other) => other !== id) : [...now, id])),
        onTick: (id) => setTicked((now) => (now?.includes(id) ? now.filter((other) => other !== id) : [...(now ?? []), id])),
        onCondition: (id) => edit({ kind: 'condition', id }),
        onData: (id) => edit({ kind: 'data', id }),
        onAdd: (place) => edit({ kind: 'add', around: place.kind === 'end' ? null : place.targetId, start: place }),
        onRemove: (id) => edit({ kind: 'remove', ids: [id] }),
    };

    const exportSections = async () => {
        const response = await exportPageSections(pageId);
        downloadJsonFile(response.data.sectionsData, generateExportFilename(`page_${keyword}`));
    };
    const showVersions = () => {
        leave(() => {
            setGroupFolded(INSPECTOR_TYPES.PAGE, 'version-history', false);
            goTo('page');
            window.setTimeout(() => {
                document.querySelector('[data-settings-group="version-history"]')?.scrollIntoView({ block: 'start' });
            }, 300);
        });
    };

    // Ids of sections that are gone meanwhile do not count.
    const tickedNow = canEdit && ticked ? ticked.filter((id) => findSection(sections, id)) : null;
    const tree = (
        <div className={classes.tree}>
            <TreeBar
                count={allSections.length}
                query={query}
                onQuery={search}
                match={query.trim() === '' ? null : { index: matches.length > 0 ? shownIndex + 1 : 0, total: matches.length }}
                onStep={step}
                isAllFolded={isAllFolded}
                onFoldAll={() => setFolded(withChildren)}
                onUnfoldAll={() => setFolded([])}
                canEdit={showsEdit}
                onAdd={openAdd}
                onRefresh={() => void refetch()}
                isRefreshing={isFetching && stored !== undefined}
                isPhone={isPhone}
                onStartTicking={() => setTicked([])}
                ticking={tickedNow && {
                    count: tickedNow.length,
                    isAll: tickedNow.length === allSections.length,
                    onAll: () => setTicked(allSections.map((section) => section.id)),
                    onNone: () => setTicked([]),
                    onRemove: () => setDialog({ kind: 'remove', ids: topMost(sections, tickedNow) }),
                    onLeave: () => setTicked(null),
                }}
            />
            <PageEditorBanner />
            {sectionsError && (
                <Alert color="red" m="md" title="The sections could not be loaded">
                    <Stack gap="sm" align="flex-start">
                        {sectionsError.message}
                        <Button variant="default" onClick={() => void refetch()}>Try again</Button>
                    </Stack>
                </Alert>
            )}
            {!sectionsError && !stored && <TreeBars />}
            {!sectionsError && stored && (
                <SectionTree
                    sections={sections}
                    pageFacts={pageData && facts}
                    open={open}
                    folded={folded}
                    ticked={tickedNow}
                    matches={matches}
                    currentMatch={matches[shownIndex] ?? null}
                    query={query}
                    isPhone={isPhone}
                    canEdit={showsEdit}
                    isAllowed={isAllowed}
                    hrefOf={addressOf}
                    onMove={move}
                    onOpenPage={() => openItem('page')}
                    onAddFirst={openAdd}
                    handlers={handlers}
                />
            )}
        </div>
    );

    const shared = language && {
        ref: settingsRef,
        languages,
        language,
        onLanguage: setChosenLanguage,
        onBack: isPhone ? () => openItem(null) : undefined,
    };
    const settings = shared && (open === 'page' ? (
        <PageInspector
            key={`page-${pageId}`}
            page={page}
            facts={facts}
            lastPublished={lastPublished}
            sectionCount={allSections.length}
            {...shared}
        />
    ) : open !== null && (
        <SectionInspector key={open} pageId={pageId} sectionId={open} onDeleted={() => goTo(null)} {...shared} />
    ));

    const livePreviewHref = canViewLivePreview ? `${ROUTES.LIVE_PREVIEW}/${encodeURIComponent(keyword)}` : undefined;
    const builderSection = dialog?.kind === 'condition' || dialog?.kind === 'data' ? findStored(stored ?? [], dialog.id) : null;

    return (
        <div className={classes.screen}>
            <div className={classes.title}>
                <EditorTitleRow
                    name={keyword}
                    state={state}
                    lastPublished={lastPublished}
                    rights={rights}
                    isUnsaved={isUnsaved}
                    lockReason={lockReason}
                    webHref={webHref}
                    livePreviewHref={livePreviewHref}
                    isPreviewOpen={isPreviewOpen}
                    isPublishing={false}
                    onPreview={() => setIsPreviewOpen(!isPreviewOpen)}
                    onPublish={() => leave(() => setDialog({ kind: 'publish' }))}
                    onCompare={() => setDialog({ kind: 'compare' })}
                    onVersions={showVersions}
                    onExport={() => run(exportSections())}
                    onCreateChild={() => setDialog({ kind: 'child' })}
                    onDelete={() => setDialog({ kind: 'delete' })}
                />
            </div>
            <div className={classes.work}>
                <EditorArrangement isPhone={isPhone} tree={tree} settings={settings || (isPhone && open === null ? null : <SettingsBars />)} />
                {isPreviewOpen && language && (
                    <PagePreview
                        keyword={keyword}
                        languageId={language.id}
                        onLanguage={setChosenLanguage}
                        followId={openSection?.id ?? null}
                        isPhone={isPhone}
                        fullHref={livePreviewHref}
                        onClose={() => setIsPreviewOpen(false)}
                    />
                )}
            </div>

            <UnsavedDialog
                opened={waiting !== null}
                name={openSection?.name ?? 'Page settings'}
                onAnswer={(answer) => void answerLeave(answer)}
            />
            {dialog?.kind === 'add' && (
                <AddSectionModal
                    opened
                    onClose={closeDialog}
                    pageId={pageId}
                    pagePlatform={toPagePlatform(pageData?.page.pageAccessType?.lookupCode)}
                    places={placesFor(sections, dialog.around).map((place) => ({
                        ...positionOf(sections, place), label: placeLabel(sections, place), isStart: isSamePlace(place, dialog.start),
                    }))}
                    onSectionCreated={showNew}
                    onSectionsImported={([first]) => {
                        if (first !== undefined) showNew(first);
                    }}
                />
            )}
            {dialog?.kind === 'remove' && dialog.ids.length > 0 && (
                <RemoveSectionsDialog
                    names={dialog.ids.map((id) => findSection(sections, id)?.name ?? `#${id}`)}
                    isRemoving={operations.isLoading}
                    onRemove={() => remove(dialog.ids)}
                    onClose={closeDialog}
                />
            )}
            {builderSection && (dialog?.kind === 'condition' || dialog?.kind === 'data') && (
                <SectionBuilders pageId={pageId} kind={dialog.kind} section={builderSection} onClose={closeDialog} />
            )}
            {dialog?.kind === 'publish' && <PublishDialog pageId={pageId} sections={sections} onClose={closeDialog} />}
            {dialog?.kind === 'compare' && publishedId !== null && (
                <ComparePublishedDialog pageId={pageId} versions={versions} publishedId={publishedId} onClose={closeDialog} />
            )}
            <CreatePageModal opened={dialog?.kind === 'child'} onClose={closeDialog} parentPage={page} />
            {dialog?.kind === 'delete' && (
                <DeletePageDialog
                    pageId={pageId}
                    keyword={keyword}
                    onClose={closeDialog}
                    onDeleted={() => {
                        useSectionFormStore.getState().discard();
                        usePageFormStore.getState().discard();
                        router.push(ROUTES.ADMIN_PAGES);
                    }}
                />
            )}
        </div>
    );
}

function isSamePlace(a: TPlace, b: TPlace): boolean {
    return a.kind === b.kind && (a.kind === 'end' || b.kind === 'end' || a.targetId === b.targetId);
}

/** The shape of the tree while it loads. */
function TreeBars() {
    return (
        <Stack gap={8} p="md" aria-busy="true" aria-label="Loading the sections">
            {[100, 92, 92, 100, 92, 84, 92, 100].map((width, index) => <Skeleton key={index} height={24} width={`${width}%`} />)}
        </Stack>
    );
}
