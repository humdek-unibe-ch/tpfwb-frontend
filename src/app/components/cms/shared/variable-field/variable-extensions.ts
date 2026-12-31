/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Extension, Node, type Extensions } from '@tiptap/core';
import Mention from '@tiptap/extension-mention';
import Placeholder from '@tiptap/extension-placeholder';
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import type { DOMOutputSpec } from '@tiptap/pm/model';
import StarterKit from '@tiptap/starter-kit';
import { findVariables, labelOf, tokensIn, tokenText, VARIABLE_NODE } from './variable-content';
import type { IVariable } from './variable.types';
import classes from './VariableField.module.css';

/** The `{{` one is typing after: where it stands, what follows it, and how a choice is put in its place. */
export interface IOpenVariable {
  from: number;
  query: string;
  choose: (variable: IVariable) => void;
}

export interface IVariableExtensionOptions {
  /** Asked at every key, so variables that come later are there. */
  getVariables: () => IVariable[];
  getPlaceholder: () => string;
  onOpenChange: (open: IOpenVariable | null) => void;
  /** True when the open list took the key. */
  onListKey: (event: KeyboardEvent) => boolean;
}

const OPENING = '{{';

/** Where a list was closed with Esc: it stays closed as long as that `{{` is there. */
const closedAt = new PluginKey<number | null>('variableListClosed');

export function closeListAt(state: EditorState, from: number): Transaction {
  return state.tr.setMeta(closedAt, from);
}

/** The icon `IconAlertTriangle`: the editor draws its blocks itself, without React. */
const WARNING_PATHS = [
  'M12 9v4',
  'M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0',
  'M12 16h.01',
];
const SVG = 'http://www.w3.org/2000/svg';

/** The same block as `VariableBlock`. */
function blockSpec(attributes: Record<string, unknown>, token: string, label: string, isKnown: boolean): DOMOutputSpec {
  // A known one gets its braces from the style sheet.
  const sign: DOMOutputSpec[] = isKnown
    ? []
    : [[
        `${SVG} svg`,
        {
          class: classes.warning, width: '14', height: '14', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
          'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
        },
        ...WARNING_PATHS.map((d) => [`${SVG} path`, { d }] as const),
      ]];
  return [
    'span',
    { ...attributes, class: classes.block, title: token, 'data-known': String(isKnown) },
    ...sign,
    ['span', { class: classes.blockLabel }, label],
  ];
}

/** One line: the document is one paragraph. */
const OneLine = Node.create({ name: 'doc', topNode: true, content: 'paragraph' });

/**
 * Runs before the list: a complete `{{token}}` that was typed or pasted becomes a block, one press of an arrow key
 * steps over a block, and a list closed with Esc stays closed.
 */
function variableRules(getVariables: () => IVariable[]) {
  return Extension.create({
    name: 'variableRules',
    priority: 200,
    addKeyboardShortcuts() {
      const step = (direction: 1 | -1) => () =>
        this.editor.commands.command(({ state, tr, dispatch }) => {
          const { empty, $head } = state.selection;
          const node = direction < 0 ? $head.nodeBefore : $head.nodeAfter;
          if (!empty || node?.type.name !== VARIABLE_NODE) return false;
          dispatch?.(tr.setSelection(TextSelection.create(tr.doc, $head.pos + direction * node.nodeSize)).scrollIntoView());
          return true;
        });
      return { ArrowLeft: step(-1), ArrowRight: step(1) };
    },
    addProseMirrorPlugins() {
      return [
        new Plugin<number | null>({
          key: closedAt,
          state: {
            init: () => null,
            apply: (tr, before) => {
              const closed = tr.getMeta(closedAt) as number | undefined;
              const at = closed ?? (before === null ? null : tr.mapping.map(before));
              if (at === null) return null;
              const end = Math.min(at + OPENING.length, tr.doc.content.size);
              return tr.doc.textBetween(at, end) === OPENING ? at : null;
            },
          },
          appendTransaction: (transactions, _before, state) => {
            if (!transactions.some((transaction) => transaction.docChanged)) return null;
            const { tr } = state;
            state.doc.descendants((node, position) => {
              for (const { from, to, token } of tokensIn(node.text ?? '')) {
                const block = state.schema.nodes[VARIABLE_NODE].create({ id: token, ...labelOf(token, getVariables()) });
                tr.replaceWith(tr.mapping.map(position + from), tr.mapping.map(position + to), block);
              }
            });
            return tr.docChanged ? tr : null;
          },
        }),
      ];
    },
  });
}

/** Enter never makes a second line. After the list, which takes Enter first. */
const noNewLine = Extension.create({
  name: 'noNewLine',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('noNewLine'),
        props: { handleKeyDown: (_view, event) => event.key === 'Enter' },
      }),
    ];
  },
});

/** Plain text and variables: no formatting, so nothing typed can get lost on its way to the stored text. */
export function variableExtensions({ getVariables, getPlaceholder, onOpenChange, onListKey }: IVariableExtensionOptions): Extensions {
  return [
    StarterKit.configure({
      document: false, blockquote: false, bulletList: false, codeBlock: false, hardBreak: false, heading: false,
      horizontalRule: false, listItem: false, listKeymap: false, orderedList: false, trailingNode: false, gapcursor: false,
      bold: false, code: false, italic: false, link: false, strike: false, underline: false,
    }),
    OneLine,
    Placeholder.configure({ placeholder: getPlaceholder }),
    variableRules(getVariables),
    noNewLine,
    Mention.extend({
      addAttributes() {
        return { ...this.parent?.(), isKnown: { default: true, rendered: false } };
      },
    }).configure({
      deleteTriggerWithBackspace: true,
      renderText: ({ node }) => tokenText(String(node.attrs.id)),
      renderHTML: ({ options, node }) =>
        blockSpec(options.HTMLAttributes, String(node.attrs.id), String(node.attrs.label), node.attrs.isKnown === true),
      suggestion: {
        char: OPENING,
        allowSpaces: true,
        // Only what stands between the last `{{` and the cursor, whatever stands before it.
        findSuggestionMatch: ({ $position }) => {
          const text = $position.nodeBefore?.text ?? '';
          const at = text.lastIndexOf(OPENING);
          const typed = text.slice(at + OPENING.length);
          if (at < 0 || !/^[^{}]*\}?$/.test(typed)) return null;
          const query = typed.replace('}', '').trimStart();
          // Whole words that fit no variable: the person writes a text, not the name of a variable.
          const words = query.slice(0, query.search(/\s\S*$/) + 1);
          if (words && findVariables(words, getVariables()).length === 0) return null;
          const from = $position.pos - text.length + at;
          return { range: { from, to: $position.pos }, query, text: text.slice(at) };
        },
        allow: ({ state, range }) => closedAt.getState(state) !== range.from,
        command: ({ editor, range, props }) => {
          editor.commands.insertContentAt(range, { type: VARIABLE_NODE, attrs: { ...props, isKnown: true } });
        },
        items: () => [],
        render: () => {
          const open = ({ range, query, command }: { range: { from: number }; query: string; command: (props: { id: string; label: string }) => void }) =>
            onOpenChange({ from: range.from, query, choose: ({ token, label }) => command({ id: token, label }) });
          return {
            onStart: open,
            onUpdate: open,
            onExit: () => onOpenChange(null),
            onKeyDown: ({ event }) => onListKey(event),
          };
        },
      },
    }),
  ];
}
