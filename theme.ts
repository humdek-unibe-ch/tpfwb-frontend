/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import type { ComponentPropsWithoutRef } from "react";
import { CloseButton, Collapse, createTheme, Modal, Pagination } from "@mantine/core";

// CloseButton's default-props type omits native button attributes.
const closeButtonName: Pick<ComponentPropsWithoutRef<"button">, "aria-label"> = { "aria-label": "Close" };

export const theme = createTheme({
  // Darker primary so filled controls and links meet WCAG AA (D377).
  primaryShade: { light: 8, dark: 8 },
  components: {
    // Mantine renders these icon-only buttons without an accessible name;
    // the CloseButton default also covers the close buttons inside Modal,
    // Drawer, Alert and Notification.
    CloseButton: CloseButton.extend({
      defaultProps: { ...closeButtonName },
    }),
    Pagination: Pagination.extend({
      defaultProps: {
        getControlProps: (control) => ({
          'aria-label': {
            first: 'First page',
            previous: 'Previous page',
            next: 'Next page',
            last: 'Last page',
          }[control],
        }),
      },
    }),
    // Modals are dismissible only via their own close / cancel control by
    // default: no accidental close on an outside click or Escape (which used to
    // discard unsaved edits, e.g. the data-table "Manage" editor). A specific
    // modal opts back in by passing `closeOnClickOutside` / `closeOnEscape`.
    Modal: Modal.extend({
      defaultProps: {
        closeOnClickOutside: false,
        closeOnEscape: false,
      },
    }),
    // A collapsed section hides its content with `display: none` and keeps it
    // mounted. Mantine 9's default (`activity`) wraps it in React <Activity>,
    // which runs the children's effect cleanups while keeping their state: a
    // Monaco editor in a collapsed card was disposed and then reused on expand,
    // and the page crashed ("InstantiationService has been disposed").
    Collapse: Collapse.extend({
      defaultProps: {
        keepMountedMode: 'display-none',
      },
    }),
    MultiSelect: {
      styles: {
        input: {
          display: 'flex',
          alignItems: 'center',
          minHeight: 36,
          paddingTop: 4,
          paddingBottom: 4,
        },
      },
    },
    // Status pills must never be clipped in dense table cells. Mantine's default
    // Badge label is `overflow: hidden; text-overflow: ellipsis` with a capped
    // width, which cut off statuses like "incompatible"/"pre-restore". Let the
    // label show in full (it still stays on one line) across every table.
    Badge: {
      styles: {
        root: { maxWidth: 'none' },
        label: { overflow: 'visible', textOverflow: 'clip' },
      },
    },
    // With a title, Mantine paints the description gray-6, which is under 4.5:1
    // on white. Dimmed is gray-7 after D377.
    Notification: {
      styles: {
        description: { color: 'var(--mantine-color-dimmed)' },
      },
    },
    Switch: {
      styles: {
        trackLabel: { color: 'var(--mantine-color-text)' },
      },
    },
  },
});
