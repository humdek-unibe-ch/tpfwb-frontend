/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * BFF Mercure subscription proxy — the one live stream per client (D318).
 *
 * Bridges the browser to a Mercure hub for real-time push:
 *
 *   browser EventSource → /api/auth/events → Mercure hub
 *                          (this BFF route)   (held by the hub, not PHP)
 *
 * The browser cannot talk to the hub directly in a portable way — Mercure
 * authenticates subscribers with a JWT (Authorization header or
 * `mercureAuthorization` cookie), and `EventSource` cannot set custom
 * headers. Proxying through this same-origin route sidesteps that.
 *
 * ## Flow
 *
 * 1. Read the session JWT from the httpOnly cookies (none: a guest).
 *    Prefer `tpfwb_impersonate` when present so the stream follows the
 *    effective user.
 * 2. Call Symfony's `GET /cms-api/v1/auth/events` for the Mercure discovery
 *    payload. Prefer `topics: [{ topic, events }]` (3h.5); fall back to the
 *    older personal + sync topic fields while older backends remain.
 * 3. Open one upstream subscription to every granted topic and pipe the
 *    hub's `text/event-stream` to the browser.
 * 4. Before the hub body, emit a one-shot `topics` SSE event listing the
 *    granted topic strings so the client can gate `IHostRealtime`.
 *
 * Guests get only the public sync topic. Plugin state, progress, impersonation,
 * system-update and `changed` all share this one stream — there is no second
 * plugin-manager SSE route.
 */

import { type NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
    AUTH_COOKIE,
    IMPERSONATE_COOKIE,
    SYMFONY_API_PREFIX,
    SYMFONY_INTERNAL_URL,
} from '../../../../config/server.config';
import { bffDiagDec, bffDiagInc, bffDiagLog } from '../../_lib/preview-diag';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface MercureBootstrap {
    hubUrl: string;
    /** Every topic the subscriber JWT grants (from `topics[].topic`). */
    topics: string[];
    token: string;
    expiresIn: number;
}

/**
 * Pull the Mercure discovery payload out of Symfony's standard response
 * envelope (`{ status, message, data, ... }`).
 */
function extractBootstrap(payload: unknown): MercureBootstrap | null {
    if (typeof payload !== 'object' || payload === null) return null;
    const candidate = (payload as Record<string, unknown>).data as
        | Record<string, unknown>
        | undefined;

    if (!candidate || typeof candidate !== 'object') return null;
    const { hubUrl, token, expiresIn, topics, impersonationTopic, systemUpdateTopic, syncTopics, pluginTopics } =
        candidate as Record<string, unknown>;
    if (typeof hubUrl !== 'string' || typeof token !== 'string') {
        return null;
    }

    let topicList: string[] = [];
    if (Array.isArray(topics)) {
        for (const entry of topics) {
            if (typeof entry === 'object' && entry !== null && typeof (entry as { topic?: unknown }).topic === 'string') {
                const t = (entry as { topic: string }).topic;
                if (t !== '') topicList.push(t);
            } else if (typeof entry === 'string' && entry !== '') {
                topicList.push(entry);
            }
        }
    }
    if (topicList.length === 0) {
        // Older bootstrap shape without `topics` (kept so a mismatched sibling still works).
        const legacy = [
            typeof impersonationTopic === 'string' ? impersonationTopic : '',
            typeof systemUpdateTopic === 'string' ? systemUpdateTopic : '',
            ...(Array.isArray(syncTopics) ? syncTopics.filter((t): t is string => typeof t === 'string') : []),
            ...(Array.isArray(pluginTopics) ? pluginTopics.filter((t): t is string => typeof t === 'string') : []),
        ].filter((t) => t !== '');
        topicList = legacy;
    }

    const unique = [...new Set(topicList)];
    if (unique.length === 0) {
        return null;
    }
    return {
        hubUrl,
        topics: unique,
        token,
        expiresIn: typeof expiresIn === 'number' ? expiresIn : 3600,
    };
}

/** Prefix the hub body with a `topics` frame the client uses for IHostRealtime grants. */
function streamWithTopicsPrefix(topics: string[], hubBody: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
    const encoder = new TextEncoder();
    const prefix = encoder.encode(`event: topics\ndata: ${JSON.stringify(topics)}\n\n`);
    return new ReadableStream({
        start(controller) {
            controller.enqueue(prefix);
            const reader = hubBody.getReader();
            const pump = (): void => {
                void reader.read().then(({ done, value }) => {
                    if (done) {
                        controller.close();
                        return;
                    }
                    if (value) controller.enqueue(value);
                    pump();
                }).catch((err: unknown) => {
                    controller.error(err);
                });
            };
            pump();
        },
        cancel(reason) {
            void hubBody.cancel(reason);
        },
    });
}

export async function GET(req: NextRequest): Promise<NextResponse> {
    const jar = await cookies();
    // No session cookie is a guest, not an error (C4): the bootstrap answers with the public
    // sync topic only, so a visitor's open page updates live too.
    const jwt = jar.get(IMPERSONATE_COOKIE)?.value ?? jar.get(AUTH_COOKIE)?.value;

    let bootstrap: MercureBootstrap;
    const bootstrapStart = Date.now();
    try {
        const bootstrapRes = await fetch(
            `${SYMFONY_INTERNAL_URL}${SYMFONY_API_PREFIX}/auth/events`,
            {
                method: 'GET',
                headers: {
                    ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
                    Accept: 'application/json',
                    'X-Client-Type': 'web',
                },
                cache: 'no-store',
                next: { revalidate: 0 },
            }
        );

        bffDiagLog('auth-events', 'bootstrap response', {
            status: bootstrapRes.status,
            ms: Date.now() - bootstrapStart,
        });

        if (!bootstrapRes.ok) {
            return new NextResponse(null, { status: bootstrapRes.status });
        }

        const parsed = extractBootstrap(await bootstrapRes.json());
        if (!parsed) {
            return new NextResponse(null, { status: 502 });
        }
        bootstrap = parsed;
    } catch (err) {
        bffDiagLog('auth-events', 'bootstrap fetch threw', {
            error: String(err),
            cause: String((err as { cause?: unknown } | null)?.cause),
        });
        return new NextResponse(null, { status: 503 });
    }
    bffDiagLog('auth-events', 'hub subscribe start', { hubUrl: bootstrap.hubUrl });

    const subscribeUrl =
        `${bootstrap.hubUrl}?` +
        bootstrap.topics.map((topic) => `topic=${encodeURIComponent(topic)}`).join('&');

    let hubResponse: Response;
    const hubStart = Date.now();
    try {
        hubResponse = await fetch(subscribeUrl, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${bootstrap.token}`,
                Accept: 'text/event-stream',
                'Cache-Control': 'no-cache',
            },
            cache: 'no-store',
            next: { revalidate: 0 },
            signal: req.signal,
        } as RequestInit);
    } catch (err) {
        bffDiagLog('auth-events', 'hub subscribe threw', {
            error: String(err),
            cause: String((err as { cause?: unknown } | null)?.cause),
        });
        // Hub unreachable. EventSource will surface `error` and reconnect.
        return new NextResponse(null, { status: 503 });
    }

    if (!hubResponse.ok || !hubResponse.body) {
        bffDiagLog('auth-events', 'hub subscribe failed', {
            status: hubResponse.status,
            ms: Date.now() - hubStart,
        });
        return new NextResponse(null, { status: hubResponse.status || 502 });
    }

    const active = bffDiagInc('auth-events-active');
    bffDiagLog('auth-events', 'stream open', { active, bootstrapHubMs: Date.now() - hubStart });
    req.signal.addEventListener('abort', () => {
        const left = bffDiagDec('auth-events-active');
        bffDiagLog('auth-events', 'stream close', { active: left });
    });

    return new NextResponse(streamWithTopicsPrefix(bootstrap.topics, hubResponse.body), {
        status: 200,
        headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-store, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
        },
    });
}
