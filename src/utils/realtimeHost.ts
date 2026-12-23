/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Plugin realtime over the tab's one live stream (`IHostRealtime`).
 *
 * `topic` is a full granted topic or a plugin topic path from `pluginTopicPath`
 * (no instance prefix): the granted `topics[].topic` that equals it or ends
 * with `'/' + topic`. An ungranted topic delivers nothing.
 *
 * Admin hooks that only need an event name (plugin-state, progress) use
 * {@link subscribeRealtimeEvent} — no second EventSource.
 */

import type { IHostRealtime } from '@tpfwb/shared/plugin-sdk';

export interface IRealtimeListener {
    topic: string;
    event: string;
    listener: (data: unknown) => void;
}

let grantedTopics: string[] = [];
const listeners: IRealtimeListener[] = [];
const eventOnlyListeners = new Map<string, Set<(data: unknown) => void>>();

/** The granted topic that matches `requested`, or null. */
export function matchGrantedTopic(requested: string, granted: readonly string[]): string | null {
    if (requested === '') {
        return null;
    }
    for (const topic of granted) {
        if (topic === requested || topic.endsWith(`/${requested}`)) {
            return topic;
        }
    }
    return null;
}

/** The stream bootstrap named these granted topics. */
export function setGrantedRealtimeTopics(topics: readonly string[]): void {
    grantedTopics = [...topics];
}

/** The one stream delivered an event. */
export function dispatchRealtimeEvent(event: string, data: unknown): void {
    for (const entry of listeners) {
        if (entry.event !== event) {
            continue;
        }
        try {
            entry.listener(data);
        } catch (error) {
            console.error('A realtime listener failed', error);
        }
    }
    for (const listener of eventOnlyListeners.get(event) ?? []) {
        try {
            listener(data);
        } catch (error) {
            console.error('A realtime listener failed', error);
        }
    }
}

/**
 * Listen to a named stream event without a topic (admin plugin state / progress).
 * Not for plugins — they use {@link gatedRealtimeHost}.
 */
export function subscribeRealtimeEvent(event: string, listener: (data: unknown) => void): () => void {
    let set = eventOnlyListeners.get(event);
    if (!set) {
        set = new Set();
        eventOnlyListeners.set(event, set);
    }
    set.add(listener);
    return () => {
        set?.delete(listener);
        if (set && set.size === 0) {
            eventOnlyListeners.delete(event);
        }
    };
}

export const realtimeHost: IHostRealtime = {
    subscribe(topic, event, listener) {
        const entry: IRealtimeListener = { topic, event, listener };
        listeners.push(entry);
        return () => {
            const index = listeners.indexOf(entry);
            if (index >= 0) {
                listeners.splice(index, 1);
            }
        };
    },
};

/**
 * Like {@link realtimeHost}, but a listener is called only while its topic
 * matches a granted topic. Used by the host services object.
 */
export const gatedRealtimeHost: IHostRealtime = {
    subscribe(topic, event, listener) {
        const wrapped = (data: unknown): void => {
            if (matchGrantedTopic(topic, grantedTopics) === null) {
                return;
            }
            listener(data);
        };
        return realtimeHost.subscribe(topic, event, wrapped);
    },
};

/** Test helper: drop grants and listeners. */
export function resetRealtimeHost(): void {
    grantedTopics = [];
    listeners.length = 0;
    eventOnlyListeners.clear();
}
