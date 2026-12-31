/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/** Scrolls only the list to its marked option; `scrollIntoView` would also scroll the page behind. */
export function keepInView(list: Element | null, option: Element | null | undefined): void {
  if (!list || !option) return;
  const frame = list.getBoundingClientRect();
  const place = option.getBoundingClientRect();
  if (place.top < frame.top) list.scrollTop -= frame.top - place.top;
  else if (place.bottom > frame.bottom) list.scrollTop += place.bottom - frame.bottom;
}
