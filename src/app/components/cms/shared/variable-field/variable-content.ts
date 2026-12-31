/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { JSONContent } from '@tiptap/core';
import type { IVariable } from './variable.types';

/** What the editor calls the node of a variable. */
export const VARIABLE_NODE = 'mention';

/** A complete `{{token}}`; without braces inside, so that an open `{{` before it stays text. */
const TOKEN = /\{\{([^{}]+)\}\}/g;

export interface ITokenPlace {
  from: number;
  to: number;
  token: string;
}

/** Where the complete tokens of a text stand. */
export function tokensIn(text: string): ITokenPlace[] {
  return Array.from(text.matchAll(TOKEN), (match) => ({
    from: match.index,
    to: match.index + match[0].length,
    token: match[1].trim(),
  })).filter(({ token }) => token !== '');
}

/** The stored form of a variable. */
export function tokenText(token: string): string {
  return `{{${token}}}`;
}

/** The token when the whole value is one variable, else null. */
export function onlyToken(value: string): string | null {
  const [first] = tokensIn(value);
  return first && first.from === 0 && first.to === value.length ? first.token : null;
}

/** The name to show; an unknown token is named after its last part: `diary.sleep_goal` is `Sleep goal`. */
export function labelOf(token: string, variables: IVariable[]): { label: string; isKnown: boolean } {
  const known = variables.find((variable) => variable.token === token);
  if (known) return { label: known.label || token, isKnown: true };
  const words = (token.split('.').pop() || token).replaceAll('_', ' ').trim() || token;
  return { label: words.charAt(0).toUpperCase() + words.slice(1), isKnown: false };
}

/** The stored text as the one paragraph of the editor. `toText` is its inverse. */
export function toContent(value: string, variables: IVariable[]): JSONContent {
  const content: JSONContent[] = [];
  let at = 0;
  const addText = (to: number) => {
    if (to > at) content.push({ type: 'text', text: value.slice(at, to) });
  };
  for (const { from, to, token } of tokensIn(value)) {
    addText(from);
    content.push({ type: VARIABLE_NODE, attrs: { id: token, ...labelOf(token, variables) } });
    at = to;
  }
  addText(value.length);
  return { type: 'doc', content: [{ type: 'paragraph', content }] };
}

export function toText(doc: JSONContent): string {
  if (doc.type === VARIABLE_NODE) return tokenText(String(doc.attrs?.id ?? ''));
  return doc.text ?? (doc.content ?? []).map(toText).join('');
}

/** The variables whose label or token contains the text; capitals do not matter. */
export function findVariables(query: string, variables: IVariable[]): IVariable[] {
  const wanted = query.toLowerCase();
  return variables.filter(({ label, token }) => label.toLowerCase().includes(wanted) || token.toLowerCase().includes(wanted));
}

export function hasUnknown(value: string, variables: IVariable[]): boolean {
  return tokensIn(value).some(({ token }) => !labelOf(token, variables).isKnown);
}
