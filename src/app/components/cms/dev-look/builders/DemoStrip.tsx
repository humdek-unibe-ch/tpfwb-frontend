/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useId, useState } from 'react';
import { Button, Select } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import classes from './BuildersDemo.module.css';

export interface IDemoSettings {
  person: 'reads-data' | 'no-data' | 'reads-only';
  lists: 'ready' | 'loading' | 'failed';
  save: 'works' | 'refused';
}

export const START_SETTINGS: IDemoSettings = { person: 'reads-data', lists: 'ready', save: 'works' };

interface IControl { name: keyof IDemoSettings; label: string; width: number; data: Array<{ value: string; label: string }> }

/** Who looks, and what goes wrong. */
const CONTROLS: IControl[] = [
  {
    name: 'person', label: 'Person', width: 158,
    data: [
      { value: 'reads-data', label: 'May read data' }, { value: 'no-data', label: 'May not read data' }, { value: 'reads-only', label: 'May only read' },
    ],
  },
  {
    name: 'lists', label: 'Lists', width: 112,
    data: [{ value: 'ready', label: 'Loaded' }, { value: 'loading', label: 'Loading' }, { value: 'failed', label: 'Not loaded' }],
  },
  { name: 'save', label: 'Save', width: 108, data: [{ value: 'works', label: 'Works' }, { value: 'refused', label: 'Is refused' }] },
];

export interface IDemoStripProps {
  settings: IDemoSettings;
  onChange: (settings: IDemoSettings) => void;
  onRestart: () => void;
}

/** Changes what the demo shows. It stands below everything, so it moves nothing one judges. */
export function DemoStrip({ settings, onChange, onRestart }: IDemoStripProps) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={classes.strip} role="region" aria-label="Demo controls">
      <span className={classes.note}>Demo, nothing is saved</span>
      <Button variant="default" className={classes.restart} onClick={() => setIsOpen(true)}>Demo controls</Button>
      <Button variant="default" className={classes.restart} onClick={onRestart}>Start again</Button>
      <ModalWrapper opened={isOpen} onClose={() => setIsOpen(false)} title="Demo controls" size="sm" disableScroll closeOnEscape>
        <div className={classes.stack}>
          {CONTROLS.map(({ name, label, width, data }) => (
            <span key={name} className={classes.control}>
              <label htmlFor={`${id}-${name}`}>{label}</label>
              <Select
                id={`${id}-${name}`}
                w={width}
                data={data}
                value={settings[name]}
                allowDeselect={false}
                onChange={(value) => value && onChange({ ...settings, [name]: value })}
              />
            </span>
          ))}
        </div>
      </ModalWrapper>
    </div>
  );
}
