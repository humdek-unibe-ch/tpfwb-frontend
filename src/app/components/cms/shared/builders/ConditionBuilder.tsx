/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useRef, useState } from 'react';
import { AddButtons } from './AddButtons';
import { Block } from './Block';
import { BuilderFrame, DocsLink, type TListsState } from './BuilderFrame';
import type { IRule, IRuleField, IRuleGroup, IVariableChoice } from './builder.types';
import { ConditionWords } from './ConditionWords';
import { HelpLabel } from './HelpLabel';
import { QuickStarts } from './QuickStarts';
import { Rules } from './RuleGroup';
import { addTo, countRules, emptyGroup, incompleteIds, newRule, sameRules } from './rule-tree';
import { EVERYBODY } from './rule-words';
import { useBuilderClose } from './useBuilderClose';
import { useBuilderSave } from './useBuilderSave';
import { useFocusAfterDraw } from './useFocusAfterDraw';
import classes from './ConditionBuilder.module.css';

export interface IConditionBuilderProps {
  sectionName: string;
  value: IRuleGroup;
  /** The condition cannot be shown as rules. */
  isUnreadable?: boolean;
  fields: IRuleField[];
  variables: IVariableChoice[];
  lists: TListsState;
  /** Whether `In words` is open; kept by who uses the builder, so it stays for the next condition. */
  isWordsOpen: boolean;
  onWordsOpen: (isOpen: boolean) => void;
  /** Null = saved; a text = why not. */
  onSave: (root: IRuleGroup) => Promise<string | null>;
  onClosed: () => void;
  onStayed?: () => void;
  /** Another number asks it to close, as the cross does. */
  closeRequest?: number;
}

/** Who sees a section: its condition as rules, in the wide side panel. */
export function ConditionBuilder({
  sectionName, value, isUnreadable = false, fields, variables, lists, isWordsOpen, onWordsOpen, onSave, onClosed, onStayed, closeRequest,
}: IConditionBuilderProps) {
  const [root, setRoot] = useState(value);
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const focus = useFocusAfterDraw(rootRef);
  const { isSaving, refusal, save: send } = useBuilderSave(onClosed);

  const canSave = !isUnreadable && lists !== 'failed';
  const isChanged = canSave && !sameRules(root, value);

  const save = async (): Promise<boolean> => {
    const incomplete = incompleteIds(root, fields);
    setMarkedIds(incomplete);
    if (incomplete.length > 0) {
      focus(`[data-rule="${incomplete[0]}"] [data-part="value"]`);
      return false;
    }
    if (!isChanged) {
      onClosed();
      return true;
    }
    return send(() => onSave(root));
  };

  const { askToClose, dialog } = useBuilderClose({
    name: `the condition of ${sectionName}`, isChanged, save, onClosed, onStayed, closeRequest, isSaving,
  });

  const change = (next: IRuleGroup) => {
    setRoot(next);
    // The last rule is gone: its buttons are drawn anew with the first picture.
    if (next.items.length === 0) focus(`[data-add="${next.id}"]`);
  };
  const add = (item: IRule | IRuleGroup, place: string, opens = false) => {
    setRoot(addTo(root, root.id, item));
    focus(place, opens);
  };
  const addRule = () => {
    const [first] = fields;
    if (!first) return;
    const rule = newRule(first);
    add(rule, `[data-rule="${rule.id}"]`);
  };
  const addGroup = () => {
    const group = emptyGroup();
    add(group, `[data-add="${group.id}"]`);
  };

  const body = () => {
    if (isUnreadable) return <p className={classes.message}>This condition cannot be shown as rules. It still works and stays as it is.</p>;
    if (lists === 'failed') return <p className={classes.message} role="alert">The lists could not be loaded. Close this and try again.</p>;
    if (root.items.length === 0) {
      return (
        <div className={classes.first}>
          <p>{EVERYBODY}</p>
          <span className={classes.limit}>Limit it:</span>
          <QuickStarts fields={fields} onStart={(rule) => add(rule, `[data-rule="${rule.id}"] [data-part="value"]`, true)} />
          <AddButtons groupId={root.id} isFull={false} hasNoFields={fields.length === 0} onRule={addRule} onGroup={addGroup} />
        </div>
      );
    }
    return (
      <>
        <Block>
          <Rules
            root={root}
            onChange={change}
            fields={fields}
            fieldVariables={variables}
            valueVariables={variables}
            lead="Show it when"
            markedIds={markedIds}
            isLoading={lists === 'loading'}
          />
        </Block>
        <Block
          title="In words"
          fold={{
            isOpen: isWordsOpen, onToggle: () => onWordsOpen(!isWordsOpen), note: `${countRules(root)} ${countRules(root) === 1 ? 'rule' : 'rules'}`,
          }}
        >
          <ConditionWords root={root} fields={fields} variables={variables} />
        </Block>
      </>
    );
  };

  return (
    <>
      <BuilderFrame
        title={`Condition of ${sectionName}`}
        rootRef={rootRef}
        refusal={refusal}
        foot={{ isChanged, isSaving, canSave, onCancel: askToClose, onSave: () => void save().then((isSaved) => !isSaved && onStayed?.()) }}
      >
        <div className={classes.intro}>
          <HelpLabel
            label="Who sees this section?"
            help="A section without a rule is shown to everybody who may open the page. Technical name: condition."
          />
          <DocsLink>How conditions work</DocsLink>
        </div>
        {body()}
      </BuilderFrame>
      {dialog}
    </>
  );
}
