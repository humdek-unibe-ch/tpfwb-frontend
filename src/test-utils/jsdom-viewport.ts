/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * jsdom 31 applies CSS media queries against its screen size (1024×768 by
 * default). Tests that need a phone-width layout change that size here.
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const environment = require('jsdom/lib/jsdom/living/window/environment.js') as {
    getScreenSize: (window?: unknown) => { width: number; height: number };
};

const DEFAULT_WIDTH = 1024;
const DEFAULT_HEIGHT = 768;

export function setJsdomScreenSize(width: number, height = DEFAULT_HEIGHT): () => void {
    const size = environment.getScreenSize();
    const previousWidth = size.width;
    const previousHeight = size.height;
    size.width = width;
    size.height = height;
    return () => {
        size.width = previousWidth || DEFAULT_WIDTH;
        size.height = previousHeight || DEFAULT_HEIGHT;
    };
}
