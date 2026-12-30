/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# 8. Admin Panel & Inspector System

Audience: Developers and technical operators.
Status: active.
Applies to: TPF Workbench Next.js frontend.
Last verified: 2026-12-29 (page editor); 2026-12-28 (admin shell).
Source of truth: Runtime code, configuration, and tests in this repository.

## Admin Shell Layout

Every admin screen wraps itself in `AdminShell` (`src/app/components/cms/admin-shell/AdminShell.tsx`), a Mantine `AppShell` with a menu and the content:

```tsx
<AdminShell fullHeightMain>
    {/* the screen; `fullHeightMain` gives it a definite height, as the page editor needs */}
</AdminShell>
```

The menu is built once and drawn in the layout the person chose:

| Part | Where | What it does |
| --- | --- | --- |
| `useAdminMenu` | `frame/useAdminMenu.tsx` | The one menu list: nine areas with their entries and actions, each on its own right. Also holds the dialogs the actions open and the pages for the search |
| `FrameRail`, `FrameOne`, `FrameTwo` | `frame/` | The layouts `rail` (icon bar with a column), `one` (one menu) and `two` (areas on top); `look.layout` chooses |
| `FramePhone` | `frame/` | Below 48em, for every layout: a bar with the burger and a drawer with the whole menu. CSS decides between it and the desktop frame, so the first paint is right on both |
| `EntryTree` | `frame/` | The entries of an area as links; open branches are kept per device in a cookie (`openItems.ts`) |
| `useShownArea` | `frame/` | Which area's entries are shown: the one of the open screen, until the person looks into another |
| `NavigationSearch` | `frame/search/` | The admin search; it finds marked-deleted pages too, for holders of the delete right |
| `AccountMenu`, `DisplaySettingsPanel` | `../account/` | The person at the foot: menu, colour, mode, collapse, shade, Profile, Log out |

To add a screen to the menu, add it to `src/config/admin-screens.ts`, give it an icon in `SCREEN_ICONS` of `useAdminMenu.tsx` and search words in `SEARCH_SCREENS` of `NavigationSearch.tsx`; `tsc` fails without them.

The landmark "Admin navigation" carries `aria-busy="true"` until the person's rights and the page list are there and the browser has taken over the server's page.

**Deleted pages.** `useAdminPages` always reads the live pages. `useDeletedAdminPages` reads `?deleted=only`, and only for a person with `admin.page.delete` and the read right of the pages. `useSelectedAdminPage` looks in both, so a deleted page opens its panel with Restore.

## The page editor

`/admin/pages/<keyword>/settings` opens the page's own settings, `/admin/pages/<keyword>/<section id>` one section (`page-editor/open-item.ts`). `/admin/pages/<keyword>` becomes `/settings` at once, so the right side is never empty (D441); a phone stays there and shows the tree. The tree of sections stands at the left, the settings of the open item at the right; on a phone one of them at a time.

Everything lives in `src/app/components/cms/pages/`:

| Part | Where | What it does |
| --- | --- | --- |
| `PageEditor` | `page-editor/` | Holds the state of the screen (folds, ticks, search, language, preview, dialogs) and ties the parts together |
| `EditorTitleRow` | `page-editor/` | Name, state of the page (`usePageState`), Preview, Publish, the menu of the page |
| `TreeBar`, `SectionTree`, `SectionRow`, `RowIcons`, `Signs` | `page-editor/` | The tree: search, fold, add, tick, drag, and what is set on a section |
| `editor-tree.ts` | `page-editor/` | Pure functions over the tree: places, allowed drops, search |
| `EditorArrangement` | `page-editor/` | Tree and settings side by side; the width is kept per device in a cookie (`usePageEditorTreeWidth` in `inspectorStore.ts`) |
| `SettingsFrame`, `SettingsGroup` | `page-editor/` | The head of the settings (name, language, Save, menu, field search) and a group of fields that folds |
| `SectionInspector`, `PageInspector` | `section-inspector/`, `page-inspector/` | The settings of a section and of the page, both inside `SettingsFrame` |
| `PagePreview`, `FloatingPreview` | `page-editor/` | The saved page in a panel over the editor; it scrolls to the open section |
| `PageEditorBanner` | `page-editor/` | Why the page cannot be changed now (the edit lock, missing rights) |

**Another section, the same screen.** Opening an item changes the address with `window.history.pushState`, not with the router: Next builds the route again for every value of `[[...slug]]`, which would close the preview, forget folds and search, and give up and take the edit lock on every click. The route reads the address with `usePathname`.

**Typed and not saved.** `sectionFormStore` and `pageFormStore` hold what is typed beside what the server holds (`saved`). `isSectionUnsaved` / `isPageUnsaved` compare the two; `load` keeps what was typed when the same item is read again (`typedValues.ts`). `useLeaveGuard` asks Save, Discard or Stay before typed text would go: on another section, a link, the admin search (`utils/leave-guard.ts`), Back (Navigation API; browsers without it do not ask) and closing the tab. Ctrl+S saves the open item and never publishes.

**Read-only.** `ReadOnlyFieldset` disables the form controls inside it and sets `ReadOnlyContext`, which the text and code editors read, because a disabled `fieldset` does not stop them.

**Who sees the page.** `GET /admin/pages/<id>` sends `seen_by`, the live groups that see the page. A page with open access says "Everyone".

Tests: `page-editor/__tests__/`, and the journeys in `e2e/admin/page-editor.spec.ts`. Specs that build a page by hand use the steps of `e2e/utils/pageEditor.ts`.

---

**[← Previous: Language System & Internationalization](./07-language-internationalization.md)** | **[Next: User Permissions & ACL System →](./09-user-permissions-acl.md)**
