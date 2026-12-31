/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IEditorSection } from '../../pages/page-editor/editor.types';
import type { IRuleField, IRuleGroup } from '../../shared/builders/builder.types';
import { conditionInWords } from '../../shared/builders/rule-words';
import { whichDataLine } from '../../shared/builders/source-words';
import { DEMO_TABLES, DEMO_VARIABLES, type IDemoSection } from './demo-data';

const SENTENCE = /^This section is shown when (.*)\. Otherwise nobody sees it\./;

/** The condition for the sign of a row: one entry per rule that must hold, alternatives in one entry. */
function signWords(root: IRuleGroup, fields: IRuleField[]): string[] {
  const parts = root.mode === 'any' ? [root] : root.items.map((item): IRuleGroup => ({ ...root, items: [item] }));
  return parts.flatMap((part) => SENTENCE.exec(conditionInWords(part, fields, DEMO_VARIABLES))?.[1] ?? []);
}

/** The made-up sections as the tree of the page editor draws them. */
export function editorSections(sections: IDemoSection[], fields: IRuleField[]): IEditorSection[] {
  return sections.map(({ id, name, style, condition, isUnreadable, sources }) => ({
    id,
    name,
    style,
    styleId: 0,
    canHaveChildren: style === 'container',
    position: id * 10,
    condition: isUnreadable ? ['a rule that cannot be shown in words'] : signWords(condition, fields),
    dataSources: sources.map((source) => whichDataLine(source, DEMO_TABLES)),
    children: [],
  }));
}
