/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Type into an input the way a person does: an `input` event the browser itself raised
 * (`isTrusted`). jsdom marks every event that `dispatchEvent` sends as untrusted and the property
 * cannot be redefined, so the event is handed to jsdom's internal dispatch with the flag set.
 * Code that tells a person's typing from a script's prefill (`event.nativeEvent.isTrusted`) can
 * only be tested this way.
 *
 * jsdom 31 stores the implementation on a private field. `implForWrapper` is the package's own
 * lookup for that field.
 */
import { createRequire } from 'node:module';
import { act, createEvent } from '@testing-library/react';

type TJsdomImpl = { isTrusted: boolean; _dispatch?: (event: unknown) => void };

const require = createRequire(import.meta.url);
const { implForWrapper } = require('jsdom/lib/generated/idl/webidl2js-internals.js') as {
    implForWrapper: (wrapper: object) => TJsdomImpl | null;
};

function implOf(object: object): TJsdomImpl {
    const impl = implForWrapper(object);
    if (!impl) {
        throw new Error('jsdom internal object not found; update test-utils/trusted-input.ts');
    }
    return impl;
}

export function typeLikeAPerson(input: HTMLInputElement, value: string): void {
    const event = createEvent.input(input, { target: { value } });
    const eventImpl = implOf(event);
    eventImpl.isTrusted = true;
    act(() => {
        implOf(input)._dispatch?.(eventImpl);
    });
}
