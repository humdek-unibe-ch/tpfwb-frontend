/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Input, Popover } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import type { EditorView } from '@tiptap/pm/view';
import { EditorContent, useEditor } from '@tiptap/react';
import docked from '../../admin-shell/theme/AdminDropdowns.module.css';
import { describedBy, FieldNotes } from './FieldNotes';
import { useCloseOnEscape } from './useCloseOnEscape';
import { findVariables, hasUnknown, labelOf, toContent, toText, VARIABLE_NODE } from './variable-content';
import { closeListAt, variableExtensions, type IOpenVariable } from './variable-extensions';
import type { IVariable } from './variable.types';
import { optionId, VariableList } from './VariableList';
import classes from './VariableField.module.css';

export interface IVariableFieldProps {
  /** Name for screen readers. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  variables: IVariable[];
  placeholder?: string;
  error?: string;
  isReadOnly?: boolean;
  hasAutoFocus?: boolean;
  /** Stands at the right end inside the field. */
  rightSection?: ReactNode;
}

/** A chosen variable, as it stands in every field. The editor draws the same one (`blockSpec`). */
export function VariableBlock({ label, token, isKnown }: { label: string; token: string; isKnown: boolean }) {
  return (
    <span className={classes.block} title={token} data-known={isKnown}>
      {!isKnown && <IconAlertTriangle size={14} className={classes.warning} aria-hidden />}
      <span className={classes.blockLabel}>{label}</span>
    </span>
  );
}

/** The line as it looks before the editor is ready, so the first picture already shows the variables. */
function FirstPicture({ value, variables, placeholder }: Pick<IVariableFieldProps, 'value' | 'variables' | 'placeholder'>) {
  const parts = toContent(value, variables).content?.[0].content ?? [];
  return (
    <p className={value ? undefined : 'is-editor-empty'} data-placeholder={placeholder}>
      {parts.map((part, index) => {
        const token = String(part.attrs?.id);
        // The parts of one text never change their order while this is drawn.
        return part.type === VARIABLE_NODE ? <VariableBlock key={index} token={token} {...labelOf(token, variables)} /> : part.text;
      })}
      {parts.length === 0 && <br />}
    </p>
  );
}

/** One line of text with variables: `{{` opens their list, a chosen one stands as a block in the text. */
export function VariableField({
  label,
  value,
  onChange,
  variables,
  placeholder = '',
  error,
  isReadOnly = false,
  hasAutoFocus = false,
  rightSection,
}: IVariableFieldProps) {
  const fieldId = useId();
  const listId = `${fieldId}-list`;
  const [isFocused, setIsFocused] = useState(false);
  const [list, setList] = useState<{ query: string; marked: number } | null>(null);

  const latest = useRef({ variables, placeholder });
  const openRef = useRef<(IOpenVariable & { marked: number }) | null>(null);
  /** What was given to `onChange` and has not come back as `value` yet. */
  const sent = useRef<string[]>([]);

  const changeList = (next: (IOpenVariable & { marked: number }) | null) => {
    openRef.current = next;
    setList((current) => {
      if (!next) return null;
      return current?.query === next.query && current.marked === next.marked ? current : { query: next.query, marked: next.marked };
    });
  };

  const onListKey = (event: KeyboardEvent): boolean => {
    const open = openRef.current;
    if (!open || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
    const items = findVariables(open.query, latest.current.variables);
    const marked = Math.min(open.marked, items.length - 1);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (items.length > 0) changeList({ ...open, marked: (marked + step + items.length) % items.length });
      return true;
    }
    if (event.key !== 'Enter' && event.key !== 'Tab') return false;
    if (items.length === 0) return event.key === 'Enter';
    open.choose(items[marked]);
    return true;
  };

  // One set for the life of the field: another one would build the editor anew.
  // eslint-disable-next-line react-hooks/refs -- the refs are read when a key is pressed, never while drawing
  const [extensions] = useState(() =>
    variableExtensions({
      getVariables: () => latest.current.variables,
      getPlaceholder: () => latest.current.placeholder,
      onOpenChange: (open) => changeList(open && { ...open, marked: openRef.current?.query === open.query ? openRef.current.marked : 0 }),
      onListKey,
    }),
  );
  const [firstContent] = useState(() => toContent(value, variables));

  const items = list ? findVariables(list.query, variables) : [];
  const marked = list ? Math.min(list.marked, items.length - 1) : -1;
  const isListOpen = list !== null && isFocused && !isReadOnly;
  const notes = { fieldId, hasUnknown: hasUnknown(value, variables), error };
  const description = describedBy(notes);
  const markedId = isListOpen && marked >= 0 ? optionId(listId, marked) : undefined;

  const attributes = useMemo(() => {
    const all: Record<string, string | undefined> = {
      role: 'textbox',
      'aria-label': label,
      'aria-multiline': 'false',
      'aria-autocomplete': 'list',
      'aria-invalid': error ? 'true' : undefined,
      'aria-describedby': description,
      'aria-readonly': isReadOnly ? 'true' : undefined,
      'aria-controls': isListOpen ? listId : undefined,
      'aria-activedescendant': markedId,
      // Mantine's dialogs leave Esc alone on such an element.
      'data-mantine-stop-propagation': isListOpen ? 'true' : undefined,
    };
    return Object.fromEntries(Object.entries(all).filter((entry): entry is [string, string] => entry[1] !== undefined));
  }, [label, error, description, isReadOnly, isListOpen, listId, markedId]);

  const editorProps = useMemo(
    () => ({
      // One that can only be read is still reached with Tab, like every such field.
      attributes: { ...attributes, class: classes.editor, ...(isReadOnly ? { tabindex: '0' } : {}) },
      // Always as plain text in one line; a pasted `{{token}}` becomes a block like a typed one.
      handlePaste: (view: EditorView, event: ClipboardEvent) => {
        const text = (event.clipboardData?.getData('text/plain') ?? '').replace(/\r\n|\r|\n/g, ' ');
        if (text) view.dispatch(view.state.tr.insertText(text).scrollIntoView());
        return true;
      },
    }),
    [attributes, isReadOnly],
  );

  const editor = useEditor({
    extensions,
    editorProps,
    content: firstContent,
    editable: !isReadOnly,
    immediatelyRender: false,
    onUpdate: ({ editor: current }) => {
      const text = toText(current.getJSON());
      if (text === (sent.current.at(-1) ?? value)) return;
      sent.current.push(text);
      onChange(text);
    },
    onFocus: () => setIsFocused(true),
    onBlur: () => setIsFocused(false),
  });

  useLayoutEffect(() => {
    latest.current = { variables, placeholder };
  }, [variables, placeholder]);

  // Tiptap reads `editable` only once.
  useEffect(() => {
    editor?.setEditable(!isReadOnly, false);
  }, [editor, isReadOnly]);

  // A value from outside. What was typed comes back here too, perhaps later than the next letter: it changes nothing.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const current = toText(editor.getJSON());
    const back = sent.current.indexOf(value);
    sent.current = value === current || back < 0 ? [] : sent.current.slice(back + 1);
    if (value !== current && back < 0) editor.commands.setContent(toContent(value, latest.current.variables), { emitUpdate: false });
  }, [editor, value]);

  // Variables that came or changed later give the blocks their names; cursor and undo stay as they are.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const { tr, doc } = editor.state;
    doc.descendants((node, position) => {
      if (node.type.name !== VARIABLE_NODE) return;
      const { label: name, isKnown } = labelOf(String(node.attrs.id), variables);
      if (node.attrs.label !== name) tr.setNodeAttribute(position, 'label', name);
      if (node.attrs.isKnown !== isKnown) tr.setNodeAttribute(position, 'isKnown', isKnown);
    });
    if (tr.docChanged) editor.view.dispatch(tr.setMeta('addToHistory', false).setMeta('preventUpdate', true));
  }, [editor, variables]);

  const wantsFocus = useRef(hasAutoFocus);
  useEffect(() => {
    if (!editor || !wantsFocus.current) return;
    wantsFocus.current = false;
    editor.commands.focus('end', { scrollIntoView: false });
  }, [editor]);

  useCloseOnEscape(isListOpen, () => {
    if (editor && openRef.current) editor.view.dispatch(closeListAt(editor.state, openRef.current.from));
  });

  return (
    <div>
      <Popover
        opened={isListOpen}
        width="target"
        position="bottom-start"
        offset={0}
        trapFocus={false}
        closeOnEscape={false}
        withRoles={false}
        withinPortal
        transitionProps={{ duration: 0 }}
        classNames={{ dropdown: `${docked.dropdown} ${classes.dropdown}` }}
      >
        <Popover.Target>
          <div>
            <Input
              component="div"
              withAria={false}
              error={Boolean(error)}
              classNames={{ input: `${docked.input} ${classes.input}` }}
              data-expanded={isListOpen || undefined}
              data-readonly={isReadOnly || undefined}
              rightSection={rightSection}
              rightSectionPointerEvents="all"
            >
              {editor ? (
                <EditorContent editor={editor} />
              ) : (
                <div {...attributes} className={classes.editor}>
                  <FirstPicture value={value} variables={variables} placeholder={placeholder} />
                </div>
              )}
            </Input>
          </div>
        </Popover.Target>
        <Popover.Dropdown>
          {list && (
            <VariableList
              id={listId}
              items={items}
              query={list.query}
              marked={marked}
              onMark={(index) => openRef.current && changeList({ ...openRef.current, marked: index })}
              onChoose={(variable) => openRef.current?.choose(variable)}
            />
          )}
        </Popover.Dropdown>
      </Popover>
      <FieldNotes {...notes} />
    </div>
  );
}
