/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import { useDebouncedValue } from '@mantine/hooks';
import { formatAdminDateTime } from '../../../../../utils/date-time.utils';
import { FirstRecords } from '../../shared/builders';
import type { IBuilderSource, IBuilderTable, IRuleGroup } from '../../shared/builders/builder.types';
import { variableLabel } from '../../shared/builders/rule-fields';
import type { ISmallTableColumn, ISmallTableRow } from '../../shared/small-table';
import { DEMO_NOW, DEMO_TABLES, DEMO_VARIABLES } from './demo-data';
import { demoRecords, routeNamesIn } from './demo-records';

/** As long as a real preview would wait before it asks the server. */
const PREPARE_MS = 400;

interface IColumn extends ISmallTableColumn { isDate: boolean }

/** The server never sends these to a preview: it shows answers, not persons. */
const PERSON_FIELDS = ['id_users', 'user_code', 'user_name'];
const ALL_NOTE = 'Every record also has its record ID, user code, user ID, user name and trigger type. Texts can use them.';
const PERSON_NOTE = 'Your texts get the chosen user fields. They are not shown here, because they name a person.';

/** The fields a source filters or sorts by, so one sees why a record is there. */
function usedFields(source: IBuilderSource): string[] {
  const inRules = (group: IRuleGroup): string[] => group.items.flatMap((item) => (item.kind === 'group' ? inRules(item) : [item.field]));
  return [...source.sort.map((row) => row.column), ...inRules(source.filter)];
}

/** All fields: the date, then what the source filters and sorts by, then the order of the form. Chosen ones keep their order. */
function columnsOf(source: IBuilderSource, table: IBuilderTable | undefined): IColumn[] {
  const names = source.isAllFields
    ? ['entry_date', ...usedFields(source), ...(table?.fields ?? []).filter((field) => !field.isAutomatic).map((field) => field.value)]
    : source.fields.map((row) => row.field);
  return [...new Set(names)].flatMap((name): IColumn[] => {
    const field = table?.fields.find((entry) => entry.value === name);
    if (!field || PERSON_FIELDS.includes(name)) return [];
    const newName = source.give === 'JSON'
      ? source.renames.find((row) => row.field === name)?.name.trim()
      : source.isAllFields ? '' : source.fields.find((row) => row.field === name)?.variable.trim();
    const isRenamed = Boolean(newName) && newName !== name;
    return [{
      key: name, label: isRenamed && newName ? newName : field.label, note: isRenamed ? field.label : undefined,
      isNumber: field.type === 'number', isDate: field.type === 'datetime',
    }];
  });
}

/** What the table cannot show. */
function noteOf(source: IBuilderSource): string | undefined {
  if (source.isAllFields) return ALL_NOTE;
  return source.fields.some((row) => PERSON_FIELDS.includes(row.field)) ? PERSON_NOTE : undefined;
}

/** The first records of a data source, from the made-up ones; the samples live only here. */
export function DemoRecords({ source }: { source: IBuilderSource }) {
  const [samples, setSamples] = useState<Record<string, string>>({});
  const wanted = useMemo(() => ({ source, samples }), [source, samples]);
  const [shown] = useDebouncedValue(wanted, PREPARE_MS);

  const { columns, rows } = useMemo(() => {
    const drawn = columnsOf(shown.source, DEMO_TABLES.find((table) => table.name === shown.source.table));
    const now = new Date(DEMO_NOW);
    return {
      columns: drawn,
      // The cells are found by the field, also when its column has a new name.
      rows: demoRecords({ ...shown.source, renames: [] }, shown.samples).map((record): ISmallTableRow => ({
        key: record.id,
        cells: Object.fromEntries(drawn.map(({ key, isDate }) => [key, isDate ? formatAdminDateTime(record[key], { now }) : record[key]])),
      })),
    };
  }, [shown]);

  return (
    <FirstRecords
      state={shown === wanted ? 'ready' : 'preparing'}
      columns={columns}
      rows={rows}
      note={noteOf(shown.source)}
      warnings={[]}
      errors={[]}
      samples={routeNamesIn(source).map((name) => ({
        name, label: variableLabel(`route.${name}`, DEMO_VARIABLES).label, value: samples[name] ?? '',
      }))}
      onSample={(name, value) => setSamples((current) => ({ ...current, [name]: value }))}
    />
  );
}
