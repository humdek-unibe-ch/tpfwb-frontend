/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { MantineThemeOverride } from '@mantine/core';

// The menu opens without a transition: with a duration Mantine opens it through animation frames
// and a timer, which a loaded full run delayed past the wait (F599). `hideDetached` is off because
// jsdom measures every element as 0x0, so the position check marks the button as scrolled away and
// hides the dropdown with `display: none`.
export const NO_MENU_TRANSITIONS: MantineThemeOverride = {
    components: { Menu: { defaultProps: { transitionProps: { duration: 0 }, hideDetached: false } } },
};
