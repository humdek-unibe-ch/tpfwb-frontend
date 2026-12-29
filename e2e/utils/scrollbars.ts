/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { Page } from '@playwright/test';

/**
 * How many vertical scrollbars the page shows (rule 12.8). Counts the document
 * when it can scroll, plus every visible element that scrolls up and down,
 * leaving out `nav` (the menu has its own rule).
 */
export async function verticalScrollbars(page: Page): Promise<number> {
  return page.evaluate(() => {
    const visible = (element: Element): boolean => {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    };

    let count = 0;
    const root = document.documentElement;
    if (root.scrollHeight > root.clientHeight && getComputedStyle(root).overflowY !== 'hidden') {
      count += 1;
    }

    for (const element of Array.from(document.querySelectorAll('*'))) {
      if (element === root || element === document.body) continue;
      if (element.closest('nav')) continue;
      if (!visible(element)) continue;
      const overflowY = getComputedStyle(element).overflowY;
      if (overflowY !== 'auto' && overflowY !== 'scroll') continue;
      if (element.scrollHeight > element.clientHeight + 1) count += 1;
    }
    return count;
  });
}
