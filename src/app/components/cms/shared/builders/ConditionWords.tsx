/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { IconAlertTriangle } from '@tabler/icons-react';
import { VariableBlock } from '../variable-field';
import type { IRuleField, IRuleGroup, IVariableChoice } from './builder.types';
import { conditionLines, EVERYBODY, unknownNote, type IWordGroup, type IWordPart } from './rule-words';
import classes from './ConditionWords.module.css';

function Words({ parts }: { parts: IWordPart[] }) {
  return parts.map((part, index) => {
    if (part.kind === 'variable') return <VariableBlock key={index} label={part.text} token={part.token} isKnown={part.isKnown} />;
    if (part.kind === 'key') return <strong key={index}>{part.text}</strong>;
    return part.kind === 'missing' ? <em key={index}>{part.text}</em> : part.text;
  });
}

/** `isStart` = it begins a line. */
const Mode = ({ mode, isStart = false }: { mode: IWordGroup['mode']; isStart?: boolean }) => (mode === 'all'
  ? <><strong>{isStart ? 'All' : 'all'}</strong> of these are true:</>
  : <><strong>{isStart ? 'At least one' : 'at least one'}</strong> of these is true:</>);

function Lines({ group }: { group: IWordGroup }) {
  return (
    <ul className={classes.lines}>
      {group.lines.map((line, index) => (
        <li key={index}>
          {'parts' in line ? (
            <div className={classes.rule}><Words parts={line.parts} /></div>
          ) : (
            <>
              <p className={classes.groupHead}><Mode mode={line.mode} isStart /></p>
              <Lines group={line} />
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export interface IConditionWordsProps {
  root: IRuleGroup;
  fields: IRuleField[];
  variables: IVariableChoice[];
}

/** What a condition means: one row per rule, a group under a coloured head (D477). */
export function ConditionWords({ root, fields, variables }: IConditionWordsProps) {
  const group = conditionLines(root, fields, variables);
  const note = unknownNote(root, variables);
  if (group.lines.length === 0) return <p className={classes.text}>{EVERYBODY}</p>;
  return (
    <div className={classes.text}>
      <p>This section is shown when {group.lines.length === 1 ? 'this is true:' : <Mode mode={group.mode} />}</p>
      <Lines group={group} />
      <p>Otherwise nobody sees it.</p>
      {note && <p className={classes.unknown}><IconAlertTriangle size={16} aria-hidden />{note}</p>}
    </div>
  );
}
