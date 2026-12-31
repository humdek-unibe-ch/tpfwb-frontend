/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { ActionIcon, Tooltip } from '@mantine/core';
import { IconHelpCircle } from '@tabler/icons-react';
import classes from './HelpLabel.module.css';

export interface IHelpLabelProps {
  label: string;
  help: string;
  /** The id of the field it names. */
  htmlFor?: string;
  id?: string;
}

/** A label with a question mark that explains it and names the technical word. */
export function HelpLabel({ label, help, htmlFor, id }: IHelpLabelProps) {
  return (
    <span className={classes.root}>
      {htmlFor ? (
        <label id={id} htmlFor={htmlFor} className={classes.label}>{label}</label>
      ) : (
        <span id={id} className={classes.label}>{label}</span>
      )}
      <Tooltip label={help} multiline w={280} events={{ hover: true, focus: true, touch: true }}>
        <ActionIcon className={classes.sign} aria-label={`Help: ${label}`}>
          <IconHelpCircle size={16} />
        </ActionIcon>
      </Tooltip>
    </span>
  );
}
