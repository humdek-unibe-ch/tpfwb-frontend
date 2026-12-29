/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# 8. Admin Panel & Inspector System

Audience: Developers and technical operators.
Status: active.
Applies to: TPF Workbench Next.js frontend.
Last verified: 2026-12-28 (admin shell; the inspector sections 2026-06-03).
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
| `EntryTree` | `frame/` | The entries of an area as links; open branches are kept in the browser under `admin-menu-open` (`openItems.ts`) |
| `useShownArea` | `frame/` | Which area's entries are shown: the one of the open screen, until the person looks into another |
| `NavigationSearch` | `frame/search/` | The admin search; it finds marked-deleted pages too, for holders of the delete right |
| `AccountMenu`, `DisplaySettingsPanel` | `../account/` | The person at the foot: menu, colour, mode, collapse, shade, Profile, Log out |

To add a screen to the menu, add it to `src/config/admin-screens.ts`, give it an icon in `SCREEN_ICONS` of `useAdminMenu.tsx` and search words in `SEARCH_SCREENS` of `NavigationSearch.tsx`; `tsc` fails without them.

The landmark "Admin navigation" carries `aria-busy="true"` until the person's rights and the page list are there and the browser has taken over the server's page.

**Deleted pages.** `useAdminPages` always reads the live pages. `useDeletedAdminPages` reads `?deleted=only`, and only for a person with `admin.page.delete` and the read right of the pages. `useSelectedAdminPage` looks in both, so a deleted page opens its panel with Restore.

## Inspector Architecture

**Modular Inspector Components**:
- `InspectorLayout`: Main layout wrapper
- `InspectorHeader`: Title, badges, and actions
- `FieldsSection`: Collapsible field groups
- `FieldRenderer`: Universal field rendering

```typescript
// Inspector component pattern
<InspectorLayout loading={isLoading} error={error}>
    <InspectorHeader
        title="Page Inspector"
        badges={[{ label: `ID: ${page.id}`, color: 'blue' }]}
        actions={[
            { label: 'Save', icon: <IconSave />, onClick: handleSave },
            { label: 'Delete', icon: <IconTrash />, onClick: handleDelete }
        ]}
    />

    <FieldsSection title="Content" collapsible>
        {contentFields.map(field => (
            <FieldRenderer
                key={field.id}
                field={field}
                value={fieldValues[field.name]}
                onChange={handleFieldChange}
            />
        ))}
    </FieldsSection>
</InspectorLayout>
```

## Page Inspector Features

**Content Management**:
- Dynamic field loading based on page configuration
- Multi-language field editing with tabs
- Real-time form validation
- Auto-save functionality (Ctrl+S)

**Page Properties**:
- Locked field editing (keyword, URL)
- Menu position management
- Access control settings
- SEO configuration

## Section Inspector Features

**Section Management**:
- Hierarchical section tree with drag-and-drop
- Section creation from style templates
- Position management
- Nested section support

**Drag & Drop System**:
- Professional visual feedback
- Edge-based drop indicators
- Auto-scroll during drag
- Accessibility support

```typescript
// Drag & Drop Implementation
const handleSectionMove = async (moveData: IMoveData) => {
    const { draggedSectionId, newParentId, newPosition } = moveData;

    if (newParentId === null) {
        // Moving to page level
        await updateSectionInPageMutation.mutateAsync({
            keyword: pageKeyword,
            sectionId: draggedSectionId,
            sectionData: { position: newPosition }
        });
    } else {
        // Moving to another section
        await updateSectionInSectionMutation.mutateAsync({
            parentSectionId: newParentId,
            childSectionId: draggedSectionId,
            sectionData: { position: newPosition }
        });
    }
};
```

---

**[← Previous: Language System & Internationalization](./07-language-internationalization.md)** | **[Next: User Permissions & ACL System →](./09-user-permissions-acl.md)**
