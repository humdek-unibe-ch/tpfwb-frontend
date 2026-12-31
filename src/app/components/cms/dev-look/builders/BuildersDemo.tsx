/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { EditorArrangement } from '../../pages/page-editor/EditorArrangement';
import { searchSections } from '../../pages/page-editor/editor-tree';
import { EditorTitleRow } from '../../pages/page-editor/EditorTitleRow';
import type { ISectionRowHandlers } from '../../pages/page-editor/SectionRow';
import { SectionTree } from '../../pages/page-editor/SectionTree';
import { TreeBar } from '../../pages/page-editor/TreeBar';
import { ConditionBuilder, DataSourceBuilder } from '../../shared/builders';
import type { IBuilderSource } from '../../shared/builders/builder.types';
import { conditionFields } from '../../shared/builders/rule-fields';
import { DEMO_LISTS, DEMO_PLUGIN_CHECKS, DEMO_TABLES, DEMO_VARIABLES, demoSections, newSource, type IDemoSection } from './demo-data';
import { editorSections } from './demo-tree';
import { DemoRecords } from './DemoRecords';
import { DemoStrip, START_SETTINGS, type IDemoSettings } from './DemoStrip';
import classes from './BuildersDemo.module.css';

const FIELDS = conditionFields(DEMO_LISTS, DEMO_PLUGIN_CHECKS);
const SAVE_MS = 600;
const FACTS = { address: '/diary-info', isOpen: false, seenBy: ['diary-pilot'], platforms: ['web' as const, 'app' as const] };

interface IOpenBuilder { kind: 'condition' | 'data'; id: number }

const tellNoDemo = () => {
  notifications.show({ id: 'no-demo', message: 'Not part of the demo' });
};

/** What is saved keeps its names, because texts use them. */
const asSaved = (source: IBuilderSource): IBuilderSource => ({
  ...source, isNameSaved: true, fields: source.fields.map((row) => ({ ...row, isVariableSaved: true })),
});

/** The builders in front of a made-up page editor. Everything lives in this component and is gone with a reload. */
export function BuildersDemo() {
  const [run, setRun] = useState(0);
  const [settings, setSettings] = useState(START_SETTINGS);
  return (
    <div className={classes.demo}>
      <DemoPage key={run} settings={settings} />
      <DemoStrip
        settings={settings}
        onChange={setSettings}
        onRestart={() => {
          setRun(run + 1);
          setSettings(START_SETTINGS);
        }}
      />
    </div>
  );
}

function DemoPage({ settings }: { settings: IDemoSettings }) {
  const isPhone = useMediaQuery('(max-width: 47.99em)') ?? false;
  const [sections, setSections] = useState(demoSections);
  const [asked, setAsked] = useState<IOpenBuilder | null>(null);
  /** The builder one asked for while another one is open. */
  const [waiting, setWaiting] = useState<IOpenBuilder | null>(null);
  const [closeRequest, setCloseRequest] = useState(0);
  const [isWordsOpen, setIsWordsOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [matchIndex, setMatchIndex] = useState(0);
  const workRef = useRef<HTMLDivElement>(null);

  const canEdit = settings.person !== 'reads-only';
  // Who may only read has no builder open.
  if (!canEdit && asked) setAsked(null);
  const open = canEdit ? asked : null;
  const section = open && sections.find((entry) => entry.id === open.id);
  const tree = useMemo(() => editorSections(sections, FIELDS), [sections]);
  const matches = searchSections(tree, query);
  const shownIndex = Math.min(matchIndex, Math.max(0, matches.length - 1));

  const openBuilder = (next: IOpenBuilder) => {
    if (open === null) setAsked(next);
    else if (open.id !== next.id || open.kind !== next.kind) {
      setWaiting(next);
      setCloseRequest(closeRequest + 1);
    }
  };
  const onClosed = () => {
    setAsked(waiting);
    setWaiting(null);
  };

  // The focus goes back to the icon in the row; on a phone the icons stand in the dots.
  const lastOpen = useRef<IOpenBuilder | null>(null);
  useEffect(() => {
    const last = lastOpen.current;
    lastOpen.current = open;
    if (open !== null || last === null) return;
    const row = workRef.current?.querySelector(`[data-section-row="${last.id}"]`);
    const word = last.kind === 'condition' ? 'Condition of ' : 'Data source of ';
    row?.querySelector<HTMLElement>(`button[aria-label^="${word}"], button[aria-label^="More for "]`)?.focus();
  }, [open]);

  const save = async (id: number, change: Partial<IDemoSection>): Promise<string | null> => {
    await new Promise((resolve) => {
      window.setTimeout(resolve, SAVE_MS);
    });
    if (settings.save === 'refused') return 'You may no longer change this page.';
    setSections((current) => current.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)));
    return null;
  };

  const handlers: ISectionRowHandlers = {
    onOpen: tellNoDemo,
    onFold: tellNoDemo,
    onTick: tellNoDemo,
    onAdd: tellNoDemo,
    onRemove: tellNoDemo,
    onCondition: (id) => openBuilder({ kind: 'condition', id }),
    onData: (id) => openBuilder({ kind: 'data', id }),
  };
  /** The links of the title row lead nowhere here. */
  const holdLinks = (event: MouseEvent) => {
    if (!(event.target as Element).closest('a')) return;
    event.preventDefault();
    tellNoDemo();
  };

  const shared = section && open && {
    sectionName: section.name,
    variables: DEMO_VARIABLES,
    lists: settings.lists,
    onClosed,
    onStayed: () => setWaiting(null),
    closeRequest,
  };

  return (
    <>
      <div className={classes.title} onClickCapture={holdLinks}>
        <EditorTitleRow
          name="diary-info"
          state="published"
          lastPublished="29 Dec, 16:20"
          rights={{ canPublish: canEdit, canDeletePage: canEdit, canExport: true, canCreatePage: canEdit, canReadVersions: true, canCompare: true }}
          isUnsaved={false}
          lockReason={null}
          webHref="#"
          livePreviewHref="#"
          isPreviewOpen={false}
          isPublishing={false}
          onPreview={tellNoDemo}
          onPublish={tellNoDemo}
          onCompare={tellNoDemo}
          onVersions={tellNoDemo}
          onExport={tellNoDemo}
          onCreateChild={tellNoDemo}
          onDelete={tellNoDemo}
        />
      </div>
      <div className={classes.work} ref={workRef}>
        <EditorArrangement
          isPhone={isPhone}
          settings={isPhone ? null : <p className={classes.hint}>Point at a row and click Condition or Data source.</p>}
          tree={
            <div className={classes.tree}>
              <TreeBar
                count={sections.length}
                query={query}
                onQuery={(text) => {
                  setQuery(text);
                  setMatchIndex(0);
                }}
                match={query.trim() === '' ? null : { index: matches.length > 0 ? shownIndex + 1 : 0, total: matches.length }}
                onStep={(by) => matches.length > 0 && setMatchIndex((shownIndex + by + matches.length) % matches.length)}
                isAllFolded={false}
                onFoldAll={tellNoDemo}
                onUnfoldAll={tellNoDemo}
                canEdit={canEdit}
                onAdd={tellNoDemo}
                onRefresh={tellNoDemo}
                isRefreshing={false}
                isPhone={isPhone}
                onStartTicking={tellNoDemo}
                ticking={null}
              />
              <SectionTree
                sections={tree}
                pageFacts={FACTS}
                open={open?.id ?? null}
                folded={[]}
                ticked={null}
                matches={matches}
                currentMatch={matches[shownIndex] ?? null}
                query={query}
                isPhone={isPhone}
                canEdit={canEdit}
                isAllowed={() => true}
                hrefOf={() => '#'}
                onMove={tellNoDemo}
                onOpenPage={tellNoDemo}
                onAddFirst={tellNoDemo}
                handlers={handlers}
              />
            </div>
          }
        />
      </div>
      {shared && open.kind === 'condition' && (
        <ConditionBuilder
          key={`condition-${section.id}`}
          {...shared}
          isWordsOpen={isWordsOpen}
          onWordsOpen={setIsWordsOpen}
          value={section.condition}
          isUnreadable={section.isUnreadable}
          fields={FIELDS}
          onSave={(condition) => save(section.id, { condition })}
        />
      )}
      {shared && open.kind === 'data' && (
        <DataSourceBuilder
          key={`data-${section.id}`}
          {...shared}
          value={section.sources}
          tables={DEMO_TABLES}
          canReadData={settings.person === 'reads-data'}
          newSource={newSource}
          renderRecords={(source) => <DemoRecords source={source} />}
          onSave={(sources) => save(section.id, { sources: sources.map(asSaved) })}
        />
      )}
    </>
  );
}
