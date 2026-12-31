/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { ActionIcon, Button, Menu, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconClipboardPlus, IconCopy, IconDots } from '@tabler/icons-react';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import type { IBuilderSource, IBuilderTable } from './builder.types';
import { sourcesFromText, sourcesToText } from './source-json';
import classes from './DataSource.module.css';

export interface ISourceMenuProps {
  open: IBuilderSource;
  /** What can be copied: every source but an untouched one. */
  sources: IBuilderSource[];
  tables: IBuilderTable[];
  onPaste: (sources: IBuilderSource[]) => void;
}

/** Moves data sources between sections: copies them as text and adds pasted ones. */
export function SourceMenu({ open, sources, tables, onPaste }: ISourceMenuProps) {
  const [isPasting, setIsPasting] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const copy = async (chosen: IBuilderSource[], message: string) => {
    try {
      await navigator.clipboard.writeText(sourcesToText(chosen));
      notifications.show({ message });
    } catch {
      notifications.show({ color: 'red', message: 'The browser did not allow copying.' });
    }
  };
  const close = () => {
    setIsPasting(false);
    setText('');
    setError(null);
  };
  const add = () => {
    const pasted = sourcesFromText(text, sources.map((source) => source.name), tables);
    if (!pasted) {
      setError('This is not a copied data source.');
      return;
    }
    onPaste(pasted.sources);
    if (pasted.missingTables.length > 0) {
      notifications.show({ color: 'yellow', message: `Not found here: ${pasted.missingTables.join(', ')}. Choose another form.` });
    }
    close();
  };

  return (
    <>
      <Menu position="bottom-end">
        <Menu.Target>
          <ActionIcon aria-label="Copy or paste data sources"><IconDots size={16} /></ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconCopy size={16} />}
            disabled={!sources.includes(open)}
            onClick={() => void copy([open], 'Copied. Paste it in the data source of another section.')}
          >
            Copy this source
          </Menu.Item>
          {sources.length > 1 && (
            <Menu.Item leftSection={<IconCopy size={16} />} onClick={() => void copy(sources, `${sources.length} sources copied.`)}>
              Copy all {sources.length} sources
            </Menu.Item>
          )}
          <Menu.Item leftSection={<IconClipboardPlus size={16} />} onClick={() => setIsPasting(true)}>Paste a source …</Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <ModalWrapper
        opened={isPasting}
        onClose={close}
        title="Paste a data source"
        size="md"
        disableScroll
        closeOnEscape
        customActions={
          <>
            <Button variant="default" onClick={close}>Cancel</Button>
            <Button variant="filled" disabled={text.trim() === ''} onClick={add}>Add</Button>
          </>
        }
      >
        <Textarea
          label="Copied data source"
          description="It is added as a new source. The ones that are here stay."
          value={text}
          onChange={(event) => {
            setText(event.currentTarget.value);
            setError(null);
          }}
          error={error}
          className={classes.jsonInput}
          autosize
          minRows={8}
          maxRows={16}
          spellCheck={false}
          data-autofocus
        />
      </ModalWrapper>
    </>
  );
}
