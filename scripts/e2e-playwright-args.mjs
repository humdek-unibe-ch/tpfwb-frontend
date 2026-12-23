/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Playwright extra arguments of an e2e profile: a named spec replaces the folder.
 */

/** The Playwright targets of a profile: the spec files the caller names, else the whole folder (F188). */
export function playwrightTargets(profileDir, extraArgs) {
    const named = extraArgs.some((arg) => !arg.startsWith('-') && arg.replaceAll('\\', '/').startsWith(`${profileDir}/`));
    return named ? extraArgs : [profileDir, ...extraArgs];
}
