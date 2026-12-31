/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { Combobox, Input, useCombobox } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import docked from '../../admin-shell/theme/AdminDropdowns.module.css';
import slimScroll from '../../admin-shell/theme/SlimScroll.module.css';
import { describedBy, FieldNotes } from './FieldNotes';
import { keepInView } from './keepInView';
import { useCloseOnEscape } from './useCloseOnEscape';
import { findVariables, labelOf, onlyToken, tokenText } from './variable-content';
import type { IVariable } from './variable.types';
import { VariableBlock } from './VariableField';
import classes from './ListField.module.css';

export interface IListFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  choices: Array<{ value: string; label: string; note?: string }>;
  /** Offered below the choices; a chosen one is stored as `{{token}}`. */
  variables?: IVariable[];
  /** Lets one use what was typed in the search. */
  allowsOwn?: boolean;
  placeholder?: string;
  error?: string;
  isLoading?: boolean;
  isReadOnly?: boolean;
  /** Shown for a value that is in no list, for example `not in the table`. */
  missingNote?: string;
}

interface IEntry {
  value: string;
  label: string;
  note?: string;
}

/** Up to this many entries one sees at a glance. */
const ENTRIES_WITHOUT_SEARCH = 7;
/** Letters typed one after another on the closed button belong to one word. */
const WORD_PAUSE_MS = 700;

function fits(text: string | undefined, query: string): boolean {
  return Boolean(text?.toLowerCase().includes(query.toLowerCase()));
}

interface IEntryListProps {
  id: string;
  label: string;
  groups: Array<{ head?: string; entries: IEntry[] }>;
  value: string;
  marked: number;
  onMark: (index: number) => void;
}

/** The entries; the marked one is always in view. */
function EntryList({ id, label, groups, value, marked, onMark }: IEntryListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    keepInView(listRef.current, listRef.current?.querySelector('[data-combobox-selected]'));
  }, [marked, groups]);

  const drawn = groups.map(({ head, entries }, position) => {
    const first = groups.slice(0, position).reduce((sum, group) => sum + group.entries.length, 0);
    const options = entries.map((entry, index) => (
      <Combobox.Option
        key={entry.value}
        id={`${id}-${first + index}`}
        value={entry.value}
        selected={first + index === marked}
        aria-selected={entry.value === value}
        onMouseMove={() => onMark(first + index)}
      >
        <span className={classes.option}>
          <span>{entry.label}</span>
          {entry.note && <span className={classes.optionNote}>{entry.note}</span>}
        </span>
      </Combobox.Option>
    ));
    return head ? <Combobox.Group key={head} label={head}>{options}</Combobox.Group> : options;
  });
  return (
    <Combobox.Options id={id} ref={listRef} aria-label={label} className={`${slimScroll.slim} ${classes.options}`}>
      {drawn}
    </Combobox.Options>
  );
}

interface ISearchProps {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  listId?: string;
  markedId?: string;
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

/** Takes the focus as soon as it is there. */
function Search({ inputRef, value, listId, markedId, onChange, onKeyDown }: ISearchProps) {
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, [inputRef]);
  return (
    <Combobox.Search
      ref={inputRef}
      withAriaAttributes={false}
      withKeyboardNavigation={false}
      aria-label="Search options"
      aria-autocomplete="list"
      aria-controls={listId}
      aria-activedescendant={markedId}
      autoComplete="off"
      data-mantine-stop-propagation
      placeholder="Search"
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      onKeyDown={onKeyDown}
    />
  );
}

/** One choice from a list; it can also be a variable or, where allowed, an own text. */
export function ListField({
  label,
  value,
  onChange,
  choices,
  variables = [],
  allowsOwn = false,
  placeholder,
  error,
  isLoading = false,
  isReadOnly = false,
  missingNote,
}: IListFieldProps) {
  const fieldId = useId();
  const listId = `${fieldId}-list`;
  const [search, setSearch] = useState('');
  const [marked, setMarked] = useState(0);
  const lastLetterAt = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const combobox = useCombobox();
  const isOpen = combobox.dropdownOpened;

  const hasVariables = variables.length > 0;
  const hasSearch = !isLoading && (hasVariables || allowsOwn || choices.length > ENTRIES_WITHOUT_SEARCH);
  const query = hasSearch ? search.trim() : '';
  const own = allowsOwn && query && ![...choices, ...variables].some((entry) => entry.label.toLowerCase() === query.toLowerCase())
    ? [{ value: query, label: `Use "${query}"` }]
    : [];
  const groups = [
    { head: hasVariables ? 'Checks' : undefined, entries: choices.filter((choice) => fits(choice.label, query) || fits(choice.note, query)) },
    {
      head: 'Variables',
      entries: findVariables(query, variables).map(({ token, label: name }) => ({ value: tokenText(token), label: name, note: token })),
    },
    { entries: own },
  ].filter(({ entries }) => entries.length > 0);
  const entries: IEntry[] = isLoading ? [] : groups.flatMap((group) => group.entries);
  const markedId = isOpen && entries.length > 0 ? `${listId}-${marked}` : undefined;

  const open = (typed = '') => {
    if (isReadOnly) return;
    setSearch(typed);
    const all = [...choices.map((choice) => choice.value), ...variables.map(({ token }) => tokenText(token))];
    setMarked(typed ? 0 : Math.max(0, all.indexOf(value)));
    combobox.openDropdown();
  };
  const close = () => {
    combobox.closeDropdown();
    combobox.targetRef.current?.focus();
  };
  const choose = (chosen: string) => {
    close();
    if (chosen !== value) onChange(chosen);
  };
  const changeSearch = (typed: string) => {
    setSearch(typed);
    setMarked(0);
  };

  /** A letter typed on the button: it goes on in the search, or marks the first entry that begins with it. */
  const typeOnButton = (letter: string) => {
    if (hasSearch) {
      if (isOpen) changeSearch(search + letter);
      else open(letter);
      return;
    }
    const isNewWord = Date.now() - lastLetterAt.current > WORD_PAUSE_MS;
    lastLetterAt.current = Date.now();
    const word = isNewWord ? letter : search + letter;
    if (!isOpen) open();
    setSearch(word);
    const found = entries.findIndex((entry) => entry.label.toLowerCase().startsWith(word.toLowerCase()));
    if (found >= 0) setMarked(found);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (isReadOnly || event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const isOnButton = event.currentTarget === combobox.targetRef.current;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (!isOpen) open();
      else if (entries.length > 0) setMarked((marked + step + entries.length) % entries.length);
    } else if (event.key === 'Enter' || (event.key === ' ' && isOnButton && !(isOpen && hasSearch))) {
      event.preventDefault();
      if (!isOpen) open();
      else if (entries[marked]) choose(entries[marked].value);
    } else if (event.key === 'Tab') {
      // From the button Tab then goes on to the next field.
      if (isOpen) close();
    } else if (isOnButton && event.key.length === 1) {
      event.preventDefault();
      typeOnButton(event.key);
    }
  };

  useCloseOnEscape(isOpen, close);

  const token = onlyToken(value);
  const variable = token === null ? null : labelOf(token, variables);
  const choice = choices.find((entry) => entry.value === value);
  const isMissing = value !== '' && !choice && !variable;
  const text = choice?.label ?? (isMissing && missingNote && !isLoading ? `${value}, ${missingNote}` : value);
  const notes = { fieldId, hasUnknown: variable?.isKnown === false, error };

  return (
    <div>
      <Combobox
        store={combobox}
        keepMounted={false}
        readOnly={isReadOnly}
        offset={0}
        classNames={{ dropdown: `${docked.dropdown} ${classes.dropdown}` }}
        onOptionSubmit={choose}
      >
        <Combobox.Target targetType="button" withAriaAttributes={false} withKeyboardNavigation={false}>
          <Input
            component="button"
            type="button"
            role="combobox"
            pointer={!isReadOnly}
            withAria={false}
            error={Boolean(error)}
            classNames={{ input: `${docked.input} ${classes.input}` }}
            rightSection={isReadOnly ? undefined : <IconChevronDown size={16} stroke={1.5} className={classes.arrow} aria-hidden />}
            aria-label={label}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-controls={markedId && listId}
            aria-activedescendant={markedId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(notes)}
            aria-readonly={isReadOnly || undefined}
            data-expanded={isOpen || undefined}
            data-readonly={isReadOnly || undefined}
            data-mantine-stop-propagation={isOpen || undefined}
            onClick={() => (isOpen ? close() : open())}
            onKeyDown={onKeyDown}
            // Firefox clicks a button when the blank is let go.
            onKeyUp={(event: KeyboardEvent) => event.key === ' ' && event.preventDefault()}
          >
            <span className={classes.value}>
              {variable && token !== null ? (
                <VariableBlock token={token} label={variable.label} isKnown={variable.isKnown} />
              ) : (
                <span className={value === '' ? classes.placeholder : classes.text} title={text || undefined}>
                  {value === '' ? placeholder : text}
                </span>
              )}
              {choice?.note && <span className={classes.valueNote}>{choice.note}</span>}
            </span>
          </Input>
        </Combobox.Target>
        <Combobox.Dropdown>
          {hasSearch && (
            <Search
              inputRef={searchRef}
              value={search}
              listId={markedId && listId}
              markedId={markedId}
              onChange={changeSearch}
              onKeyDown={onKeyDown}
            />
          )}
          {entries.length > 0 ? (
            <EntryList id={listId} label={label} groups={groups} value={value} marked={marked} onMark={setMarked} />
          ) : (
            <div role="status" className={classes.empty}>{isLoading ? 'Loading …' : 'Nothing found.'}</div>
          )}
        </Combobox.Dropdown>
      </Combobox>
      <FieldNotes {...notes} />
    </div>
  );
}
