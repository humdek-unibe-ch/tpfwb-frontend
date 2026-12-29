/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { parseAsString, useQueryState } from 'nuqs';
import { useIsClient } from './useIsClient';

const KEY_PATTERN = /^[A-Za-z0-9]{8}$/;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const storageListeners = new Set<() => void>();

function subscribeStorage(onStoreChange: () => void): () => void {
  storageListeners.add(onStoreChange);
  return () => {
    storageListeners.delete(onStoreChange);
  };
}

function emitStorage(): void {
  storageListeners.forEach((listener) => listener());
}

function searchKey(screenId: string, key: string): string {
  return `tpfwb-list-search:${screenId}:${key}`;
}

function addressKey(screenId: string): string {
  return `tpfwb-list-address:${screenId}`;
}

function readStorage(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (sessionStorage.getItem(key) === value) return;
    sessionStorage.setItem(key, value);
  } catch {
    // Private mode: the search then works until the next refresh.
    return;
  }
  emitStorage();
}

function removeStorage(key: string): void {
  try {
    if (sessionStorage.getItem(key) === null) return;
    sessionStorage.removeItem(key);
  } catch {
    // Private mode.
    return;
  }
  emitStorage();
}

function randomKey(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
}

function presentQuery(): string {
  if (typeof window === 'undefined') return '';
  return window.location.search.replace(/^\?/, '');
}

function storedSearch(screenId: string, key: string | null): string {
  if (!key || !KEY_PATTERN.test(key)) return '';
  return readStorage(searchKey(screenId, key)) ?? '';
}

/**
 * The search of an admin list: the address holds only a random key `s`, the text lives in the tab
 * (`sessionStorage`), so a name or an e-mail never stands in an address (D414).
 */
export function useListSearch(screenId: string): { search: string; setSearch: (text: string) => void; ready: boolean } {
  const [key, setKey] = useQueryState('s', parseAsString.withOptions({ history: 'replace' }));
  const isClient = useIsClient();
  const fromStorage = useSyncExternalStore(
    subscribeStorage,
    () => storedSearch(screenId, key),
    () => '',
  );
  const [draft, setDraft] = useState<string | null>(null);
  const [seenKey, setSeenKey] = useState(key);
  if (key !== seenKey) {
    setSeenKey(key);
    setDraft(null);
  }

  const setSearch = (text: string) => {
    if (!text) {
      if (key) removeStorage(searchKey(screenId, key));
      setDraft('');
      void setKey(null);
      return;
    }
    const nextKey = key && KEY_PATTERN.test(key) ? key : randomKey();
    writeStorage(searchKey(screenId, nextKey), text);
    setDraft(text);
    void setKey(nextKey);
  };

  return { search: draft ?? fromStorage, setSearch, ready: !key || isClient };
}

/** Writes the present query string of the list whenever it changes, so Back can restore it. */
export function useRememberListAddress(screenId: string): void {
  useEffect(() => {
    writeStorage(addressKey(screenId), presentQuery());
  });
}

/** `path`, and after mounting `path?<remembered query>`. */
export function useListReturnHref(screenId: string, path: string): string {
  const remembered = useSyncExternalStore(
    subscribeStorage,
    () => readStorage(addressKey(screenId)),
    () => null,
  );
  return remembered ? `${path}?${remembered}` : path;
}
