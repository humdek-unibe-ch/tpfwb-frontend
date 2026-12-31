---
name: TPF Workbench admin
description: One theme file sets the look of the admin in three accents, light and dark; screens are built from shared parts and set no colour, font size, corner or shadow of their own.
colors:
  ink: "#18181B"
  indigo: "#4F46E5"
  teal: "#0B7285"
  page: "#F4F5F7"
  panel: "#FFFFFF"
  line: "#E4E6EA"
  field-border: "#C9CED6"
  hover: "#EEF0F3"
  press: "#E1E3E7"
  text: "#18181B"
  dimmed: "#5F6672"
  good: "#267A36"
  warn: "#B45309"
  bad: "#C92A2A"
typography:
  title:
    fontFamily: "Inter Variable, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  heading:
    fontFamily: "Inter Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
  body:
    fontFamily: "Inter Variable, system-ui, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.55
  secondary:
    fontFamily: "Inter Variable, system-ui, sans-serif"
    fontSize: "0.75rem"
    lineHeight: 1.55
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace"
    fontSize: "0.75rem"
rounded:
  sm: "4px"
  md: "6px"
spacing:
  xs: "10px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.panel}"
    rounded: "{rounded.md}"
    height: "32px"
  button-destructive:
    textColor: "{colors.bad}"
    rounded: "{rounded.md}"
    height: "32px"
  card:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.md}"
    padding: "16px"
  input:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    height: "32px"
---

# Design System: TPF Workbench admin

## Overview

**Creative North Star: "The Lab Notebook"**

A working tool for research teams: calm, plain and exact. It is dense where the data is dense, and the words are short and plain. Like a lab notebook, every page is an orderly record that a researcher can trust and come back to.

**One theme file sets the look:** `src/app/components/cms/admin-shell/theme/adminTheme.ts` with its `AdminTheme.module.css`. It holds every colour, font size, corner, control size and state. `AdminThemeProvider` applies it to the admin only; participant pages keep the root `theme.ts`, also where they are drawn inside the admin (`PublicThemeScope`). A screen sets none of these itself. The gate `src/app/components/cms/__tests__/admin-look.test.ts` refuses it in the files that `src/config/admin-look-files.json` lists as redesigned; a redesign round adds its files there. In those files the same test also refuses an own table, side panel or dialog: the shared parts are `AdminListTable`, `ItemView` with its frame `SidePanel`, `ModalWrapper` and, for a few rows only to look at, `SmallTable`; an exception stands in `own_parts_allowed` and needs the user's yes. There is one look across all admin screens (rule 12.2): if a screen needs something a shared part cannot do, extend the shared part for everyone.

**Key Characteristics:**
- Three accents a person chooses from, Ink (the start), Indigo and Teal, each in light, dark and auto. The choice is kept in their account.
- A theme colours what one acts on, everything chosen and, half as strong, the heads of blocks and the column names; Ink keeps them grey. Text, page, lines and status colours are the same in all (D468).
- Flat: white panels on a light grey page, thin lines instead of shadows.
- Sizes for a mouse and bigger ones for a finger.
- Shared parts for every repeated pattern: title row, filter card, admin table, modal, count tiles.
- Light and dark, laptop and phone width are all first-class.

## Colors

### The accent
Buttons, links, the open menu entry, a ticked box, the open tab, the open part of joined buttons, and, half as strong, the heads of blocks and the column names. It is the default colour of every Mantine part (`primaryColor: 'accent'`), so a screen passes no `color` for it. Where a choice marks the selected thing, it is `color={isActive ? 'accent' : 'gray'}`. Ink keeps the heads and the column names grey.

| Accent | Mode | Fill | Pointed at | Pressed | Text on the fill | Selected background | Text on it | As text, ring, field border |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ink | light | `#18181B` | `#2E2E33` | `#47474F` | `#FFFFFF` | `#E1E3E7` | `#18181B` | `#18181B` |
| Ink | dark | `#F4F4F5` | `#E4E4E7` | `#CFCFD4` | `#18181B` | white, 14 % | `#F4F4F5` | `#F4F4F5` |
| Indigo | light | `#4F46E5` | `#4338CA` | `#3730A3` | `#FFFFFF` | `#E0E7FF` | `#3730A3` | `#4F46E5` |
| Indigo | dark | `#5B5BD6` | `#5151C6` | `#4545AE` | `#FFFFFF` | the fill, 25 % | `#F4F4F5` | `#A9AEF5` |
| Teal | light | `#0B7285` | `#095C6B` | `#074A56` | `#FFFFFF` | `#D9F0F4` | `#095C6B` | `#0B7285` |
| Teal | dark | `#0E7C86` | `#0C6D76` | `#0A5C64` | `#FFFFFF` | the fill, 28 % | `#F4F4F5` | `#7CC5CC` |
| Variable | | `--mantine-primary-color-filled` | `--mantine-primary-color-filled-hover` | `--admin-fill-press` | `--admin-on-accent` | `--admin-tint` | `--admin-tint-text` | `--admin-accent-text` |

### Surfaces and text

| What | Variable | Light | Dark |
| --- | --- | --- | --- |
| The page behind the panels | `--admin-page` | `#F4F5F7` | `#101113` |
| Panel: card, table, dialog, menu, title row | `--mantine-color-body`, `--admin-panel` | `#FFFFFF` | `#1A1B1E` |
| A list that opens over the page | `--admin-raised` | `#FFFFFF` | `#232428` |
| Line | `--admin-line` | `#E4E6EA` | `#2E3035` |
| Border of a field or a default button | `--mantine-color-default-border` | `#C9CED6` | `#3F4249` |
| Pointed at | `--admin-hover` | `#EEF0F3` | `#25262B` |
| Pressed | `--admin-press` | `#E1E3E7` | `#33353B` |
| Text | `--mantine-color-text` | `#18181B` | `#F4F4F5` |
| Secondary text (`c="dimmed"`) | `--mantine-color-dimmed` | `#5F6672` | `#A1A1AA` |
| Heads of blocks and column names | `--admin-head` | Ink: `--admin-shade`; Indigo and Teal: the tint, 50 % | the same rule, scheme by scheme |

### Status colours
The same in every accent: green (`--admin-good`) is done, yellow or orange (`--admin-warn`) is waiting or warning, red (`--admin-bad`) is error or destructive, blue is information or a state such as "queued", gray is off or neutral.

### Named Rules
**The Accent-Is-Not-A-Status Rule.** Blue is a state or a kind, never "the main colour". A button, a link, a count or a selected thing takes the accent. The gate lists the files that may use blue.

**The Word-and-Colour Rule.** Always pair a colour with a word or an icon. Colour alone never says a state.

**The No-Hex Rule.** Screens use Mantine props (`c="dimmed"`, `color="red"`) or the variables above, never hex values. Text on a background in the accent is `--admin-on-accent`, never white: in dark Ink the fill is nearly white.

## Typography

**Body Font:** Inter, from our own server (`@fontsource-variable/inter`), then the system font
**Mono Font:** ui-monospace stack, only for ids and code

### Hierarchy

| Size | Mantine | Use |
| --- | --- | --- |
| 18 px, 600 | `xl`, `h1`, `h2` | the title of a screen, from `PageHeader` |
| 16 px, 600 | `lg`, `h3`, `h4` | the heading of a block |
| 14 px | `sm`, `md`, `h5`, `h6` | normal text, buttons, fields, menu entries, tables, labels |
| 12 px | `xs` | hints, badges, dates, errors under a field |
| 11 px | `--admin-rail-font` | only the words under the icons of the icon bar |
| 16 px in a field, touch only | | so a phone does not zoom the page |

Weights: 400, 500 for buttons and labels, 600 for headings and the open entry. Badges and the column names of every table are written in normal letters, not in capitals.

### Named Rules
**The Tabular Figures Rule.** Numbers in table columns use tabular figures (set in a CSS module), so columns line up.

**The Matching Names Rule.** Sentence case for messages, descriptions and new labels. Existing names keep the wording the other screens already use, so they match everywhere: screen names in the menu (Title Case, from the screen registry) and the filter card ("Date From", "Date To", "Apply Filters"). Do not "fix" them on one screen.

## Layout

Spacing scale: `xs` inside a control group, `sm` between related fields, `md` between blocks, `lg` to `xl` between page sections. Stack vertical blocks with `Stack gap="md"`. Filters, tabs and selection live in the URL (`nuqs`).

- **First screen:** at most two blocks (header, filters) sit above the first content row, and real content is visible without scrolling on a laptop screen. Count tiles are the one allowed extra block, and the header count folds them away.
- **Within reach:** a control people use while reading a list (rows per page, filters) sits where they already are, never only at the bottom of the list.
- **Full width:** list screens (`AdminPageContainer`) use the whole width of the screen, with no cap and no centring, so a wide screen shows more columns instead of empty margins.
- **Every width, from phone up:** rows of fields and filter rows wrap; side-by-side fields stack; a wide table scrolls sideways inside its own card, never the whole page; nothing important is only reachable by hover.
- **Modals:** a modal never scrolls. Widen it and use columns; on a phone it may go full screen. If a list inside can grow without limit, only that list scrolls in a fixed-height area.

### The title row
Every screen starts with `PageHeader` inside `AdminPageContainer`: 56 px high, as high as the logo row, with a line over the full width of the screen. It holds the back step, the title (`h1`), what belongs right after it (`titleSuffix`), the count and, at the right, the screen's buttons. When they do not fit, the buttons wrap below and the row grows. The subtitle stands under the line. Nothing stands above the title row. A redesigned list sets `sticky`, so the row stays on top and writes its height as `--admin-title-height` on `AdminPageContainer` (`data-admin-page`). `note` stands after the count, quiet; on a phone it takes a line of its own under the row.

### Heads
Every screen uses these heads; a screen sets none of its own.

| Head | Look |
| --- | --- |
| Title row | `PageHeader`, 56 px, as high as the logo row |
| Head of a block | 52 px with its line inside, title 16 px 600, background `--admin-head` (`BlockCard`, the settings groups and the heads of the section blocks) |
| Column names | `--admin-head` on the panel, so a sticky bar stays opaque |
| Heading of a day inside a list | 36 px, 14 px 600, `--admin-tint` with `--admin-tint-text` over the full width (D480). Decided, not built yet: it comes with the participant timeline |
| Bar of the side panel | `--admin-tint`, as today |

### Control sizes
The size depends on mouse or finger (`pointer: coarse`), not on the width. The theme sets it; a `size` a screen passes changes nothing.

| Control | Variable | Mouse | Finger |
| --- | --- | --- | --- |
| Button, field, menu entry | `--admin-control` | 32 px | 44 px |
| Small button in a row (`size="compact-*"`) | `--admin-control-small` | 28 px | 44 px |
| Icon button | `--admin-icon-button` | 28 px | 44 px |
| Table row, at least | `--admin-row` | 40 px | 52 px |
| Checkbox, radio, switch | `--admin-box` | 20 px | 24 px |
| What one hits around them | `--admin-hit` | 28 px | 44 px |
| Text in a field | `--admin-field-text` | 14 px | 16 px |

### Named Rules
**The First Screen Rule.** Real content is visible without scrolling on a laptop screen.

**The One Line Rule.** What stands side by side lines up to the pixel: the bars of neighbouring columns (the menu's search included) have one height and their controls one middle line, the first line below runs at one height from edge to edge, and in a column everything begins and ends at the same edges (of an icon button the icon counts). A fixed height holds its own line. Measure it in the browser, also at 150 % screen scaling.

**The Slim Scrollbar Rule.** What scrolls up and down inside the page (the menu, the view of one item) uses `SlimScroll.module.css` in `cms/admin-shell/theme/`: slim, without arrows, in a place of its own, shown while one points at it and always for a finger. `data-slim-scroll-host` on a part around it makes the bar show while one points anywhere at that part, such as a whole panel. Never hide a scrollbar without this: a person must see that there is more (D450, D452).

**The Hand Rule.** Everything one can click shows the hand, also a row or a box that is not a button. What is off shows the arrow, text fields the text mark, what one drags the grab hand. The theme does it for every Mantine part; an own `<div>` or `<tr>` with a click sets it itself (D451).

## Elevation & Depth

Flat. White panels (`Paper withBorder`, `Card withBorder`) lie on the grey page. Depth comes from the thin line, not from shadows. Only what floats has a shadow: dropdowns, menus, notifications, modals, the view of one item.

### Named Rules
**The One Surface Rule.** No shadows for decoration, no nested cards, no side-stripe borders.

## Shapes

Corners are 6 px on cards, fields, buttons and modals (the default; `radius="md"` is the same). The view of one item alone has 16 px at its top left (D449). Pills only for small things such as badges. Lines are 1 px and neutral.

**How a selected thing is marked:** by its whole background (`--admin-tint` with `--admin-tint-text`), never by a coloured line at its edge.

## Components

Use the shared parts; do not copy them (paths under `src/app/components/`).

### Which component for what
**The One List Rule.** Look here first (rule 12.14, D470). One job has one component on every screen. A job that is not in the list is asked, not solved with an own part. A new shared component gets its row after the user's OK on the demo it comes from. To make one different, name the redesigned screens that use it, then the user chooses: everywhere, or an exception here.

State: **built** is on a real screen. **demo** is in the code and waits for the user's OK, so it can still change. **approved** has that OK and comes to the real screen next. **to change** is decided, and the code does not follow it everywhere yet (F881). A screen that has not had its round may still use something older; that is not a pattern to copy.

| Job | Component | When, and when not | From | State |
| --- | --- | --- | --- | --- |
| **Frame of a screen** | | | | |
| Title row | `PageHeader` in `AdminPageContainer` | every screen | frame | built |
| Two work areas side by side | `EditorArrangement` | editors only | page editor | built |
| Head, search and body of settings | `SettingsFrame` | the settings of an editor | page editor | built |
| Fields that fold | `SettingsGroup` | groups of fields in settings | page editor | built |
| Card with a head | `BlockCard` | one subject in one to three sentences | dashboard | approved (D476), real screen next |
| **Lists** | | | | |
| Table | `AdminListTable` | every list | Users | built |
| Very small table | `SmallTable` | a few rows only to look at | builders | approved (D479) |
| Search of a list | `ListSearch` | in the bar on top of the table | Users | built |
| Filters | `FilterCard`, `FilterActions`, `FilterToggleButton` | hidden until needed | Users | built |
| Actions for ticked rows | `SelectionBar` | in the place of the bar | Users | built |
| Several badges in a cell | `BadgeList` | the first, then `+2` | Users | built |
| Nothing to show | `EmptyState` | says why, and the next step | Users | built |
| **Panels and dialogs** | | | | |
| Look at one item | `ItemView` | opened with the eye of the row | Users | built |
| Edit beside the page | `SidePanel` with `size="edit"` | big builders | builders | approved (D479) |
| Dialog | `ModalWrapper` | every dialog, also a form | frame | built |
| Ask before blocking or deleting | `ConfirmActionModal` | every such question | Users | built |
| Ask before typed text is lost | `UnsavedDialog` | wherever one types and can leave | page editor | built |
| Foot with Save | `SaveFoot` | every panel and dialog that saves (D458) | builders | approved (D479); `ModalWrapper` to change |
| **Fields** | | | | |
| Choose one from a list | `ListField` | always; a search appears from eight entries on (D471) | builders | approved (D479); Users and page editor to change |
| Choose several from a list | Mantine `MultiSelect`, `searchable` and `clearable` | groups, roles | Users | built |
| Choose between a few short words | `Choice` | all words in view at once, for example "Views" and "Visitors"; not in the filter card | builders, dashboard | approved (D479); one component instead of three to change |
| A setting that is on or off | Mantine `Switch` | always (D473) | Users | built; page editor to change |
| Tick items of a list | Mantine `Checkbox` | rows, columns; never a setting | Users | built |
| Text that can hold a variable | `VariableField` | every such field, one look (D466, D478) | builders | approved (D479); other fields to change |
| Date, date and time | Mantine `DatePickerInput`, `DateTimePicker` | to enter one | builders | approved (D479) |
| Label | above the field, in sentence case | always; required fields with `withAsterisk` | Users | built |
| Help one must know | one short sentence below the field | always visible, for example "Max 16 characters" (D472) | Users, builders | to change: in Users it stands above the field |
| Longer help | a question mark after the label | a click opens a small box that stays until it is closed (D472) | page editor, builders | to change: today an (i) icon and a tooltip |
| Language of the texts | `LanguageSwitch` | one button, always in view, in the head of the settings (D437) | page editor | built; older screens use `locale-tabs` until their round |
| **Signs and numbers** | | | | |
| Icon button | `IconAction` | its tooltip says its name | page editor | built |
| Button that is off for a reason | `ReasonButton` | the reason in the tooltip | page editor | built |
| A time | `AdminDateTime` | every time on a screen | Users | built |
| Count split by status | `StatusBar` | parts of one total | dashboard | approved (D476), real screen next |
| Related numbers in one line | `KeyFigures` | no big number cards | dashboard | approved (D476), real screen next |
| Top few of something | `ShortRanking` | a few rows with a thin bar | dashboard | approved (D476), real screen next |
| **Builders** | | | | |
| Steps of one task | `StepBar` | up to three steps, each can be opened at any time; arrows (D475) | builders | approved (D479) |
| Block that folds | `Block` with `fold` | a result one may hide; closed it says in short what is in it | builders | approved (D479) |
| Condition | `ConditionBuilder` | every condition | builders | approved (D479) |
| Data source | `DataSourceBuilder` | every data source | builders | approved (D479) |

Only for their own screen, not to reuse: the tree, its bar and the floating preview of the page editor, `AddSectionModal`, `EditorBanner`, the chart of the dashboard.

### States
The theme draws them; a screen adds none.

| State | How it looks |
| --- | --- |
| Pointed at | the hand on everything one can click (`cursorType` in the theme, D451); a light grey background; a filled button one step darker (in dark Ink, less white) |
| Pressed | one step stronger; a red quiet button gets a thin red line inside. Nothing moves |
| Keyboard | a 2 px ring, 2 px away, in the accent; only after Tab, never after a click |
| Selected | the whole background |
| Off | faded to 45 %, normal arrow, no reaction |
| Loading | a spinner in the button, the width stays |

### Buttons
- **Primary:** one filled button for the main action of a screen or modal.
- **Others:** `default`, `light` or `subtle` variant.
- **Destructive:** red only for destructive actions.
- **Icon-only:** `ActionIcon` with an `aria-label`; it is grey and quiet by default, red for delete.
- **Saving:** a button that saves shows its own loader.

### Inputs / Fields
- **Style:** label above the field, required fields marked by Mantine's `withAsterisk`, what one must know in one short sentence below the field (`description`, with `inputWrapperOrder` so that it stands below), longer help behind a question mark after the label (D472), the error under the field; no placeholder as the only label.
- **States:** pointed at, the border gets darker; while typing, border and a 1 px line in the accent, no ring; error, a red border and red 12 px text below; off, faded.
- **Dropdowns and date pickers:** the admin theme (`theme/admin-theme.ts`) opens every Select, MultiSelect, Autocomplete, TagsInput and date picker docked flush under its input at its width, like the admin search. Participant pages are not affected.

### Navigation
- **One menu list, three layouts** (`cms/admin-shell/frame/`; `useAdminMenu` is the list). Each person chooses: *Icon bar* (the start: a dark bar of 80 px, beside it the search and the entries of one area in 270 px; on Dashboard, which has no entries, the search alone), *One menu* (300 px, the areas fold in place) or *Two levels* (areas in a top bar of 56 px, entries at the left in 270 px). All three show the same entries with the same rights; on a phone everybody has the same drawer. A change of the menu is made in the list, never in one layout.
- **An entry is a link** with an icon and one line of text: cut with dots when it is too long, the full name in a tooltip. The open one has the tint over its whole row. Pages stand in groups that fold; a level is 16 px further in. An area without an entry the person may open is not drawn.
- **Collapse** is the first item of the left menu in every layout, at one place on every screen; in *One menu* the search stands above it, on one line with the bar of the screen (D434); "Expand menu" stands left of the title in *Two levels*. Ctrl+B does the same, Ctrl+K opens the search.
- **What one can start from an area** ("Create page") stands with words above its entries, as icons in *One menu*. No title repeats the name of the area.
- **The foot** (`FootItem`): Debug (only while debug is on), then preview mode with its word, "Published" or "Drafts" in the orange of a warning, then the person. In *Two levels* the same three stand at the right of the top bar.
- **`More`** appears in the top bar only when an area finds no room (`areasBehindMore` in `frameSizes.ts`).
- **The list at the name** (`cms/account/AccountMenu.tsx`): how the admin looks for this person (menu, colour, mode, collapsed menu, shade behind the open branch), Profile and Log out.
- **Back:** `PageHeader` with `back={{ label, href }}` (or `BackButton` from `shared/common/BackButton.tsx` where there is no `PageHeader`) is the one back control. It is a subtle button with an arrow left of the page title, named after the list it returns to ("All users", "All apps", "All plugins").
- **Tabs:** Mantine `Tabs` with a 16 px icon on the left and a count `Badge` on the right where the tab is a list. The selected tab is in the URL (`?tab=`) and panels use `pt="md"` (Audit Logs, Plugin detail, Participant timeline).

### Modals
`ModalWrapper` (`shared/common/CustomModal/`) for every modal, with the standard header, footer and buttons. `saveColor` colours the save button when the action is destructive. `ConfirmActionModal` is the shared question before blocking, deleting and the like: size `md`, no inner scroll, Cancel and a red filled confirm button.

### The filter card
`FilterCard` with `FilterActions` (`shared/common/FilterControls.tsx`) on every list screen.
- Every field has a visible label. The fields sit side by side and wrap; the search takes the free width (`flex: '1 1 280px'`). A redesigned list has its search in the bar of the table, not in the card.
- Apply Filters, Reset and Refresh stand at the right of the fields, on the same line, when all of it fits on one line (D446). When it does not, they go below at the right and the fields wrap over the full width. `FilterCard` does this; a screen adds nothing.
- Starts hidden: the **Filters** button in the page header (`FilterToggleButton`, same `screenId` as the card) opens and closes it. The button shows how many filters are applied, so a hidden card still says the list is filtered, and the choice stays per screen and browser. On a phone the same control is an icon button (`iconOnly`) beside the search, with the number at its corner. `onToggle` runs on every click. Exceptions that stay always shown: a screen where the filters choose what to show (Data Management) and filter cards inside a dialog (no `screenId`).
- Rows per page (10/20/50/100, default 20) is one of its fields.
- Changes wait as a draft until Apply Filters (dates and rows per page too), which stays disabled until something changed.
- Two similar filters say what each applies to ("Deleted tables", "Deleted rows").
- Reference: Assets; for a redesigned list, Users.

### Admin table
A redesigned list uses `AdminListTable` in `cms/shared/admin-table/`. `AdminDataTable` stays for a screen until its round (D416) and is not used for a new one.

`AdminListTable`:
- Order of a row: tick box, icons, name, then the other columns. Nothing is pinned at the right. The ID is hidden until Columns shows it; then it stands between the icons and the name and is pinned with them (`meta.pinned`).
- The bar on top holds the search at the left (`ListSearch`) and `ColumnsMenu` with the pages at the right. "Showing …" stands once, below the last row (`AdminTableFooter`). While rows are ticked, `SelectionBar` takes the place of that bar at the same height.
- One scrollbar up and down, the page's. The title row, the bar and the column names stay at the top; a sideways scrollbar stays in view at the bottom when the table is wider than the screen. `select`, `actions` and the column with `meta.pinned` stay at the left.
- `meta.icons` sizes a column of icon buttons; `meta.width` is a fixed width; the column without either takes the rest, at least `meta.minWidth` (200 px when omitted).
- A row is at least 52 px high. The open view marks its row over the whole width.
- Keep the column definitions (`useMemo`) and hand what changes to the cells through a context (`UserCells.tsx`): new definitions draw every cell anew, and the focus cannot go back to the button that opened something.
- Filters, sorting and page stand in the address, the search in the tab (`useAdminListAddress.ts`). Another search, filter, sorting or page clears the ticks.
- Reference: Users (`cms/users/users-list/UsersList.tsx`).
- On a phone there is no table: search and the Filters icon, then one item per row, then the count and the pages.
- Short lists of badges use `BadgeList` (the first, then `+2`, the whole list on pointing or focus).

`AdminDataTable` (screens not yet in their round), built on `adminTableClasses`, `SortHeader` and `AdminTableFooter`:
- The page bar sits above and below the table.
- A Columns panel (`ColumnsMenu`): core columns such as ID and name are always shown; each screen picks a useful default set, not only the core; "Reset to default"; the choice is kept per device.
- Column names stay on top inside a box no taller than the screen.
- The identifying column and Actions stay pinned when the table scrolls sideways; on a phone only the identifying column does.
- The Actions column grows with the icon buttons: its `meta.width` is measured with 22 px buttons.
- Fixed column widths (`meta.width`, one flexible column), so nothing moves when rows arrive.
- Row actions in a fixed order: view, download, edit, delete. Rare or destructive ones go in a `Menu`, with delete last and red.

### Cards, key figures and short rankings
A start page and a summary use these parts; a screen builds none of its own.

- **`BlockCard`** (`cms/shared/block-card/`): a card with a head. Title, body of sentences, optional link at the foot. Use it where a person reads one to three sentences about one subject. No big number alone.
- **`StatusBar`** (`cms/shared/status-bar/`): one slim bar of parts and, below it, a dot, the number and the word of each part that occurs. Use it for a count split by status.
- **`KeyFigures`** (`cms/shared/key-figures/`): groups of numbers in one line, a thin line between groups. Use it for a row of related numbers; a hint is a question-mark button named by the hint.
- **`ShortRanking`** (`cms/shared/short-ranking/`): a short list of at most a few rows, drawn with `SmallTable` on a computer and two lines per entry on a phone. The bar follows the first value.

### Small table
`SmallTable` in `cms/shared/small-table/` is for a few rows one only looks at, such as the first records of a data source: no search, sorting, pages, column choice or row icons (D464). Every other list uses `AdminListTable`. A screen gives it a `label`, columns and rows and builds no small table of its own.
- Column names are 12 px and quiet. A row is 33 px high with a thin line below it, except the last; nothing changes when one points at it.
- A cell is one line, cut with dots, with the whole text in its tooltip. Numbers stand at the left in tabular figures; a column with `isNumber` is never cut.
- When it is too wide, only the table scrolls sideways; it can be reached with Tab.

### The view of one item
**The One Panel Rule.** `SidePanel` in `cms/shared/side-panel/` is the only panel that opens at the side of an admin screen (D452). `ItemView` in `cms/shared/item-view/` fills it with one item to read: every list whose items one can look at uses it, with the eye as the first icon of the row; a screen gives it only the icon, name, state, facts, actions and sections. No own `Drawer`, no second side panel, no other colour, width, corner or gap. What a screen needs beyond them extends the shared part, so every panel gets it. The phone menu is the one drawer. Reference: `UserView.tsx`.

The panel lies over the right of the screen, 420 px wide to read, as a sheet: 8 px free below the title row, a 16 px round corner at the top left, a thin line and a shadow, flush with the right edge and the bottom of the window (D448, D449). While it is open the page shows no scrollbar; its place is kept, and the title row reaches over it, so nothing moves. When the content does not fit, the view has the slim scrollbar, shown while one points at the panel (D450, D452). On a phone it fills the screen under the app header, without gap, round corner or shadow. On top a bar in the tint of the accent (`--admin-tint`, as the open row) says that a panel is open (D447): the icon (20 px), the title (16 px, 600), the state and, always in the top right corner, the cross (D463). It is as high as the bar of the table. A title that is too long is cut with dots, the whole one in a tooltip; the state never shrinks. Below the bar, in the page colour, stand one line of facts and at most two buttons; without them there is no such part. Below it, sections with the label above the value, two columns, a long value over the full width. A list of more than five shows five and `Show all 14`. Esc or the cross closes it and returns the focus to the button that opened it. Esc closes what lies on top first: a menu, a list or a dialog, then the view.

**The wide kind, to edit** (`size="edit"`, D457): 860 px, at most the width of the window. The bar, what stands in `top` and the foot stay in view, only the body scrolls, and the page behind does not. Esc and a click beside it do not close it. It gives no focus back; who opens it does. On a phone it fills the screen like the view.

**The foot of what saves** (`SaveFoot`, D458, D474): one line in the tint of the bar on top, as high as every bar (`--admin-bar`), with a thin line on top. At the left `Unsaved changes` with a dot, only after a change; at the right Cancel and Save, which shows its own loader. Where nothing can be saved, only Close stands there.

### Dates and times
`AdminDateTime` in `cms/shared/admin-date-time/` for every time on a screen; `formatAdminDateTime` / `formatAdminDateTimeFull` (`utils/date-time.utils.ts`) where only text fits, such as a tooltip.
- One format in the viewer's local time: "Today, 14:05", "Yesterday, 09:12", "3 Dec, 12:47", the year only when it is not this year. Weekday, seconds and zone on hover.
- A time without an offset is read as local time; pass `zoneless="utc"` only for an endpoint that sends UTC (registration codes).

### Count tiles
`StatusTiles` in `cms/shared/status-tiles/`.
- Read-only counts of everything the person can see (not the filtered list), with an "Other" tile so they always add up, and the applied status outlined. Filtering stays with the filter card.
- The header count shows the total and folds the tiles away and back (`PageHeader` `badgeToggle`). They start folded, and an opened screen stays open per device.

### Empty, loading and error states
- **The first picture is the final one** (rule 12.10): on a reload nothing changes its language, moves or resizes. How: `docs/developer/ssr-bff-architecture.md` section 6.3a.
- **Empty:** `EmptyState` (with an optional `action`) in `shared/common/` says why the list is empty and, when it helps, offers the next step.
- **Loading:** a `Skeleton` in the shape of the content it replaces, not a page-centre spinner, and only on the first load. On a reload (Refresh, Apply Filters, a change saved elsewhere), the current content stays visible with no overlay, and only the Refresh button shows a spinner, when the person pressed it.
- **No early numbers:** never show a count, percentage or verdict before its data has loaded (no "0" in a header badge, no "All clear"). Show a placeholder instead (`PageHeader` `badgeLoading`). Placeholders keep the loaded layout: the same tiles, column widths and page bars, so nothing jumps when the data arrives.
- **Errors:** errors from requests go through `showErrorNotification`.

### Trees and drag and drop
For page sections and asset folders:
- A drop between rows lands beside them, at their level. A drop between top-level rows means the top level, so no separate "top level" target is needed.
- A line shows where the drop lands.
- Dragging is a shortcut only: every move can also be done from a menu.

### Edit-in-place
`EditorArrangement` with `SettingsFrame` and `SettingsGroup` (the page editor is the reference: `cms/pages/page-editor/`). Also:
- `DecisionDialog` when the server asks before it writes;
- `LockedField`, `FieldLabelWithTooltip`, `locale-tabs`.

### Motion and icons
- **Motion** only shows a change of place or state (a fold opening, tiles revealed). It is short (about 200-350 ms), and there is none with reduced motion.
- **Icons** come from `@tabler/icons-react` only.

## Do's and Don'ts

### Do:
- **Do** start from the real data and the task the user comes to do. Give every state a visible place (loading, empty, error, and the data's own states).
- **Do** look at the real page in light and dark, on a laptop and at phone width, and next to a neighbouring admin screen, before calling it done.

### Don't:
Common mistakes in admin screens; check for them before finishing.
- **Don't** stack boxes (title, tools, summary, filters) that push content below the first screen.
- **Don't** add stat cards other than the shared `StatusTiles` and `BlockCard` with sentences, cards inside cards, eyebrow labels, gradient text or decorative motion.
- **Don't** let content jump while loading: no placeholders with a different number of items or other column widths than the loaded screen.
- **Don't** make a list control (rows per page) reachable only by scrolling to the bottom, or add a second filter toggle next to the shared Filters button.
- **Don't** build filters differently from the shared filter card: no segmented buttons, chips, filters that apply on every change, buttons beside fields that wrap onto a second line, or fields without a visible label.
- **Don't** start an expanded row's details at the cell edge or under the icon. They start where the row's text starts (past its icon and indent).
- **Don't** add a second style of something shared: another back link, a raw `Modal`, a one-off table or empty message.
- **Don't** set `comboboxProps` or `popoverProps` that undo the docked dropdowns (offset, width) without a reason.
- **Don't** use hex colours, `color="blue"` for a button or a mark, `style={{}}` for spacing or colour, colour as the only sign of a state, or new UI or icon libraries.
- **Don't** repeat the same sentence in a badge, a column and a title, or show technical values (ids, hashes, enum names) as the main text.
- **Don't** open a modal from a modal, or let a modal scroll.
- **Don't** check a layout at only one desktop width. Watch for fields that overflow, a page that scrolls sideways, and actions hidden on a phone.
- **Don't** show a relative time ("3 hours ago") without an exact time next to it or in a tooltip.
