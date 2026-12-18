/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
export { PluginRuntime, getPluginRuntime, _resetPluginRuntime } from './PluginRuntime';
export type {
    IPluginManifest,
    IPluginManifestEntry,
    IPluginRuntimeSnapshot,
    IPluginRuntimeOptions,
    IPluginVersionWarning,
    TPluginStyleComponent,
    TPluginFieldRendererComponent,
    TPluginVersionWarningKind,
} from './PluginRuntime';
export {
    PluginsProvider,
    usePluginRuntime,
    usePluginStyleComponent,
    usePluginFieldRenderer,
    usePluginAdminPages,
    usePluginMenuItems,
    usePluginFeatureFlags,
    usePluginVersionWarnings,
} from './PluginsProvider';

/**
 * Re-export the universal Mercure subscription hook from the shared
 * plugin SDK. Plugins that contribute admin pages or styles to this
 * frontend can import it directly from this barrel so they do not need
 * to take a peer dependency on `@tpfwb/shared/plugin-sdk` themselves.
 *
 * Host wiring (D318): the hook no longer opens an EventSource. It
 * subscribes through `IHostRealtime` on the one `/api/auth/events`
 * stream (`realtimeHost` / `gatedRealtimeHost`).
 */
export { usePluginRealtime } from '@tpfwb/shared/plugin-sdk';
export type {
    IUsePluginRealtimeOptions,
    IUsePluginRealtimeResult,
    IRealtimeTransport,
    TRealtimeTransportFactory,
} from '@tpfwb/shared/plugin-sdk';
