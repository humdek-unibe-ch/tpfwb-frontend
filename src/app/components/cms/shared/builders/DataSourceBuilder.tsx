/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import { Tabs } from '@mantine/core';
import { BuilderFrame, DocsLink, TopRow, type TListsState } from './BuilderFrame';
import type { IBuilderSource, IBuilderTable, ISourceProblem, IVariableChoice, TStep } from './builder.types';
import { FirstRecords } from './FirstRecords';
import { filterFields } from './rule-fields';
import { incompleteIds } from './rule-tree';
import { sameSource, sameSources } from './same-sources';
import { problemsOf } from './source-problems';
import { fieldsLine, whichDataLine, whichRecordsLine } from './source-words';
import { SourceTabs } from './SourceTabs';
import { SourceMenu } from './SourceMenu';
import { StepBar } from './StepBar';
import { useBuilderClose } from './useBuilderClose';
import { useBuilderSave } from './useBuilderSave';
import { useFocusAfterDraw } from './useFocusAfterDraw';
import { WhichData } from './WhichData';
import { WhichFields } from './WhichFields';
import { WhichRecords } from './WhichRecords';
import classes from './DataSource.module.css';

export interface IDataSourceBuilderProps {
  sectionName: string;
  value: IBuilderSource[];
  tables: IBuilderTable[];
  variables: IVariableChoice[];
  lists: TListsState;
  /** `admin.data.read` */
  canReadData: boolean;
  newSource: () => IBuilderSource;
  renderRecords: (source: IBuilderSource) => ReactNode;
  /** Null = saved; a text = why not. */
  onSave: (sources: IBuilderSource[]) => Promise<string | null>;
  onClosed: () => void;
  onStayed?: () => void;
  /** Another number asks it to close, as the cross does. */
  closeRequest?: number;
}

/** Where the focus goes for a problem: the first field that is missing something. */
function placeOf(source: IBuilderSource, problem: ISourceProblem, tables: IBuilderTable[]): string {
  const isBlank = (text: string) => text.trim() === '';
  if (problem.at === 'rules') {
    const table = tables.find((entry) => entry.name === source.table);
    return `[data-rule="${incompleteIds(source.filter, table ? filterFields(table) : [])[0]}"] [data-part="value"]`;
  }
  const rows = problem.at === 'fields'
    ? source.fields.map(({ id, field, variable }) => ({ id, field, second: variable }))
    : problem.at === 'renames' ? source.renames.map(({ id, field, name }) => ({ id, field, second: name })) : [];
  const row = rows.find(({ field, second }) => isBlank(field) || isBlank(second));
  if (row) return `[data-row="${row.id}"] [data-cell="${isBlank(row.field) ? 0 : 1}"]`;
  return `[data-at="${problem.at}"]`;
}

/** Which saved answers a section shows: its data sources, in the wide side panel. */
export function DataSourceBuilder({
  sectionName, value, tables, variables, lists, canReadData, newSource, renderRecords, onSave, onClosed, onStayed, closeRequest,
}: IDataSourceBuilderProps) {
  const id = useId();
  /** The source that stands there because there is none; untouched it is not saved. */
  const [blank, setBlank] = useState<IBuilderSource | null>(() => (value.length === 0 ? newSource() : null));
  const [sources, setSources] = useState(blank ? [blank] : value);
  const [openId, setOpenId] = useState(sources[0].id);
  const [step, setStep] = useState<TStep>(1);
  const [isOrderOpen, setIsOrderOpen] = useState(false);
  /** The sources one tried to save: only these say what is missing. */
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const focus = useFocusAfterDraw(rootRef);
  const { isSaving, refusal, save: send } = useBuilderSave(onClosed);

  const isUntouched = (source: IBuilderSource) => blank !== null && source.id === blank.id && sameSource(source, blank);
  const toSave = sources.filter((source) => !isUntouched(source));
  const canSave = lists !== 'failed';
  const isChanged = canSave && !sameSources(toSave, value);

  const source = sources.find((entry) => entry.id === openId) ?? sources[0];
  const table = tables.find((entry) => entry.name === source.table) ?? null;
  const problems = checkedIds.includes(source.id) && !isUntouched(source) ? problemsOf(source, tables) : [];
  const problemAt = (at: string) => problems.find((problem) => problem.at === at)?.text;

  const open = (sourceId: string) => {
    setOpenId(sourceId);
    setStep(1);
    setIsOrderOpen(false);
  };
  const change = (next: IBuilderSource) => setSources((current) => current.map((entry) => (entry.id === next.id ? next : entry)));
  const add = () => {
    const added = newSource();
    setSources([...sources, added]);
    open(added.id);
    focus('[data-at="name"]');
  };
  /** Pasted ones take the place of the source nobody has touched. */
  const paste = (pasted: IBuilderSource[]) => {
    setSources([...toSave, ...pasted]);
    open(pasted[0].id);
  };
  const remove = () => {
    const index = sources.indexOf(source);
    const left = sources.filter((entry) => entry !== source);
    if (left.length === 0) {
      const first = newSource();
      setBlank(first);
      left.push(first);
    }
    setSources(left);
    open(left[Math.min(index, left.length - 1)].id);
    focus('[role="tab"][aria-selected="true"]');
  };

  const save = async (): Promise<boolean> => {
    setCheckedIds(toSave.map((entry) => entry.id));
    for (const entry of toSave) {
      const [problem] = problemsOf(entry, tables);
      if (problem) {
        setOpenId(entry.id);
        setStep(problem.step);
        if (problemsOf(entry, tables).some(({ at }) => at === 'sort' || at === 'limit')) setIsOrderOpen(true);
        focus(placeOf(entry, problem, tables));
        return false;
      }
    }
    if (!isChanged) {
      onClosed();
      return true;
    }
    return send(() => onSave(toSave));
  };

  const { askToClose, dialog } = useBuilderClose({
    name: `the data source of ${sectionName}`, isChanged, save, onClosed, onStayed, closeRequest, isSaving,
  });

  const records = () => {
    const none = { columns: [], rows: [], warnings: [], errors: [], samples: [], onSample: () => {} };
    if (!canReadData) return <FirstRecords state="no-right" {...none} />;
    if (source.table === '') return <FirstRecords state="no-table" {...none} />;
    return renderRecords(source);
  };

  const shared = { source, onChange: change, problemAt, isLoading: lists === 'loading' };
  const steps = [
    { step: 1 as const, name: 'Which data', line: whichDataLine(source, tables) },
    { step: 2 as const, name: 'Which records', line: whichRecordsLine(source) },
    { step: 3 as const, name: 'Fields', line: fieldsLine(source) },
  ].map((entry) => ({ ...entry, hasProblem: problems.some((problem) => problem.step === entry.step) }));

  return (
    <Tabs value={source.id} onChange={(next) => next && open(next)}>
      <BuilderFrame
        title={`Data source of ${sectionName}`}
        rootRef={rootRef}
        refusal={refusal}
        top={canSave && (
          <>
            <TopRow>
              <SourceTabs sources={sources} openId={source.id} canRemove={!isUntouched(source)} onRemove={remove} onAdd={add} />
              <SourceMenu open={source} sources={toSave} tables={tables} onPaste={paste} />
              <DocsLink>How data sources work</DocsLink>
            </TopRow>
            <TopRow>
              <StepBar id={id} steps={steps} open={step} onOpen={setStep} />
            </TopRow>
          </>
        )}
        foot={{ isChanged, isSaving, canSave, onCancel: askToClose, onSave: () => void save().then((isSaved) => !isSaved && onStayed?.()) }}
      >
        {canSave ? (
          <Tabs.Panel value={source.id} key={source.id}>
            <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${step}`} className={classes.step}>
              {step === 1 && blank !== null && sources.length === 1 && source.id === blank.id && (
                <p className={classes.quietText}>No data source yet. This is the first one.</p>
              )}
              {step === 1 && <WhichData {...shared} tables={tables} canReadData={canReadData} />}
              {step === 2 && (
                <WhichRecords {...shared} table={table} variables={variables} isOrderOpen={isOrderOpen} onOrderOpen={setIsOrderOpen} />
              )}
              {step === 3 && <WhichFields {...shared} table={table} variables={variables} />}
              {records()}
            </div>
          </Tabs.Panel>
        ) : (
          <p className={classes.text} role="alert">The lists could not be loaded. Close this and try again.</p>
        )}
      </BuilderFrame>
      {dialog}
    </Tabs>
  );
}
