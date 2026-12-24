/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Accessibility assertion helper (canonical Testing Rule 34, Slice 11).
 *
 * Runs axe-core against the current page and fails on any `serious` or
 * `critical` WCAG 2.0/2.1 A/AA violation. Lower-impact findings (`minor`,
 * `moderate`) are reported in the log but do not block — they are tracked as
 * debt, not gates, so the a11y check is meaningful without being noisy.
 *
 * The failure message lists each blocking rule with its help URL so the fix
 * is actionable straight from CI output (Rule 17: assert the public, visible
 * effect; here the effect is "the page is operable by assistive tech").
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

/** Admin checks still audit `main`; public checks audit the whole page. */
const CONTENT_SELECTOR = 'main';

const NON_BLOCKING_RULE_IDS = new Set<string>();

/** Admin selectors that still fail `color-contrast` after the theme change; the rule itself stays blocking. */
export const ADMIN_CONTRAST_EXCLUDE: string[] = [];

/**
 * Wait until fades and slides are over. A dialog that is still fading in has blended colours, so axe
 * would measure a contrast nobody reads. Endless animations (a loader) are not waited for.
 */
async function waitForAnimationsToEnd(page: Page): Promise<void> {
    await page.evaluate(
        () => new Promise<void>((resolve) => {
            const startedAt = performance.now();
            let quietSince = startedAt;
            const tick = (): void => {
                const now = performance.now();
                const moving = document.getAnimations().some((animation) =>
                    animation.playState === 'running' && Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)));
                if (moving) {
                    quietSince = now;
                }
                // A transition starts a few frames after its element is mounted, so one quiet frame is not enough.
                if (now - quietSince >= 200 || now - startedAt >= 5_000) {
                    resolve();
                    return;
                }
                requestAnimationFrame(tick);
            };
            tick();
        }),
    );
}

async function audit(page: Page, selector: string | null, label: string, exclude: readonly string[] = []): Promise<void> {
    await waitForAnimationsToEnd(page);
    let builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
    if (selector) {
        builder = builder.include(selector);
    }
    for (const item of exclude) {
        builder = builder.exclude(item);
    }
    const results = await builder.analyze();

    // `!= null` narrows out both null and undefined (axe types impact as
    // `ImpactValue | null`), leaving a plain string for Set.has().
    const seriousOrCritical = results.violations.filter((v) => v.impact != null && BLOCKING_IMPACTS.has(v.impact));
    const blocking = seriousOrCritical.filter((v) => !NON_BLOCKING_RULE_IDS.has(v.id));
    const trackedDebt = seriousOrCritical.filter((v) => NON_BLOCKING_RULE_IDS.has(v.id));

    if (results.violations.length > 0) {
        // Surface everything (including non-blocking + tracked debt) for triage.
        const debtNote = trackedDebt.length
            ? `, ${trackedDebt.length} tracked-debt (${[...new Set(trackedDebt.map((v) => v.id))].join(', ')})`
            : '';
        // eslint-disable-next-line no-console -- e2e diagnostic output to surface a11y violations during test runs
        console.log(
            `[a11y] ${label}: ${results.violations.length} violation(s), ${blocking.length} blocking${debtNote}.`,
        );
    }

    const summary = blocking
        .map((v) => {
            const nodes = v.nodes
                .slice(0, 8)
                .map((node) => `      ${node.target.join(' ')} :: ${(node.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 180)}`)
                .join('\n');
            return `  - [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node(s)) ${v.helpUrl}\n${nodes}`;
        })
        .join('\n');

    expect(blocking, `Serious/critical accessibility violations on ${label}:\n${summary}`).toHaveLength(0);
}

export async function expectNoSeriousA11yViolations(page: Page, label: string): Promise<void> {
    await audit(page, CONTENT_SELECTOR, label, ADMIN_CONTRAST_EXCLUDE);
}

/** Public pages: the whole document, including header, footer and skip link. */
export async function expectNoSeriousA11yViolationsWhole(page: Page, label: string): Promise<void> {
    await audit(page, null, label);
}

/**
 * The same gate for one region instead of `main`: a dialog is rendered in a
 * portal outside the main landmark, so it needs its own check.
 */
export async function expectNoSeriousA11yViolationsIn(page: Page, selector: string, label: string): Promise<void> {
    await audit(page, selector, label);
}
