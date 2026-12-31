/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useRef } from 'react';
import { Button } from '@mantine/core';
import { AddButtons } from './AddButtons';
import { Block } from './Block';
import type { IRule, IRuleField, IRuleGroup, IVariableChoice } from './builder.types';
import { Choice } from './Choice';
import { HelpLabel } from './HelpLabel';
import { addTo, changeRule, countRules, emptyGroup, MAX_LEVELS, MAX_RULES, newRule, removeFrom, setMode } from './rule-tree';
import { RuleLine } from './RuleLine';
import { useFocusAfterDraw } from './useFocusAfterDraw';
import classes from './Rules.module.css';

export interface IRulesProps {
  root: IRuleGroup;
  onChange: (root: IRuleGroup) => void;
  fields: IRuleField[];
  /** Variables for what is checked; left out where only fields can be checked. */
  fieldVariables?: IVariableChoice[];
  valueVariables: IVariableChoice[];
  /** The words before `all` / `any`: `Show it when`, `Use records where`. */
  lead: string;
  leadHelp?: string;
  /** Said in place of the first line while there is no rule. */
  emptyText?: string;
  markedIds: string[];
  isLoading?: boolean;
  missingNote?: string;
}

const MODES: Array<{ value: 'all' | 'any'; label: string }> = [{ value: 'all', label: 'all' }, { value: 'any', label: 'any' }];

interface IGroupProps extends IRulesProps {
  group: IRuleGroup;
  level: number;
  isFull: boolean;
  /** Gives the focus to a place that is drawn next. */
  focus: (selector: string) => void;
  onRemove?: () => void;
}

function Group({ group, level, isFull, focus, onRemove, ...rules }: IGroupProps) {
  const { root, onChange, fields, lead, leadHelp, emptyText, markedIds } = rules;

  const addRule = () => {
    const [first] = fields;
    if (!first) return;
    const rule = newRule(first);
    onChange(addTo(root, group.id, rule));
    focus(`[data-rule="${rule.id}"]`);
  };
  const addGroup = () => {
    const added = emptyGroup();
    onChange(addTo(root, group.id, added));
    focus(`[data-add="${added.id}"]`);
  };
  const remove = (id: string) => {
    onChange(removeFrom(root, id));
    focus(`[data-add="${group.id}"]`);
  };

  const isRoot = level === 1;
  const isEmptyRoot = isRoot && group.items.length === 0 && emptyText !== undefined;
  const leadLabel = isEmptyRoot ? emptyText : lead;
  /** Rules and groups are counted apart, from 1. */
  const placeOf = (item: IRule | IRuleGroup) => group.items.filter(({ kind }) => kind === item.kind).indexOf(item) + 1;

  return (
    <div className={classes.group}>
      <div className={classes.head}>
        {isRoot && (leadHelp ? <HelpLabel label={leadLabel} help={leadHelp} /> : <span className={classes.lead}>{leadLabel}</span>)}
        {!isEmptyRoot && (
          <>
            <Choice label="How many must be true" value={group.mode} choices={MODES} onChange={(mode) => onChange(setMode(root, group.id, mode))} />
            <span>of these are true</span>
          </>
        )}
        {onRemove && <Button variant="default" size="compact-sm" className={classes.atEnd} onClick={onRemove}>Remove group</Button>}
      </div>
      {group.items.map((item) => {
        if (item.kind === 'group') {
          return (
            <div key={item.id} role="group" aria-label={`Group ${placeOf(item)}`}>
              <Block tone={level === 1 ? 'grey' : 'white'}>
                <Group {...rules} group={item} level={level + 1} isFull={isFull} focus={focus} onRemove={() => remove(item.id)} />
              </Block>
            </div>
          );
        }
        return (
          <RuleLine
            key={item.id}
            rule={item}
            place={placeOf(item)}
            fields={fields}
            fieldVariables={rules.fieldVariables}
            valueVariables={rules.valueVariables}
            isMarked={markedIds.includes(item.id)}
            isLoading={rules.isLoading}
            missingNote={rules.missingNote}
            onChange={(rule) => onChange(changeRule(root, rule))}
            onRemove={() => remove(item.id)}
          />
        );
      })}
      <AddButtons
        groupId={group.id}
        isFull={isFull}
        hasNoFields={fields.length === 0}
        onRule={addRule}
        onGroup={level < MAX_LEVELS ? addGroup : undefined}
      />
    </div>
  );
}

/** The rules of a condition or of a filter, with groups in groups. */
export function Rules(props: IRulesProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const focus = useFocusAfterDraw(rootRef);
  return (
    <div ref={rootRef}>
      <Group {...props} group={props.root} level={1} isFull={countRules(props.root) >= MAX_RULES} focus={focus} />
    </div>
  );
}
