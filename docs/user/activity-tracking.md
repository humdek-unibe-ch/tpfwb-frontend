<!--
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
-->

# Participant activity tracking

Audience: researchers and study operators who set up tracking in the CMS.
Status: active.
Applies to: TPF Workbench frontend Host Admin (`/admin/activity`, `/admin/activity/events`).
Last verified: 2026-12-19 (a reader has the search and no tick buttons); 2026-12-18 (activity settings history, activity log).
Source of truth: `/admin/activity` UI, section setting `track_clicks`, profile switch, `POST /activity/events`.

## Set it up before your study starts

**Nothing is recorded before tracking is on, and only for the pages, clicks and people you choose on the Participant activity screen. Activity that was not recorded cannot be recovered later.**

Turn tracking on and choose who and what to record **before** participants start the study. Enabling it mid-study does not recreate earlier visits.

## The five layers

Open **Users → Participant activity** (`/admin/activity`). The red warning at the top cannot be dismissed. Anyone who may read the screen can open **History of activity settings** from the header; Save stays with the update right.

1. **On / off** — Record participant activity. While this is off, nothing is stored.
2. **Record** — Time on pages and/or Clicks on marked sections (each has its own checkbox).
3. **Who** — All signed-in users, or only members of groups marked **Track activity of members**.
4. **Personal choice** — Always on (no switch), they switch it on (opt-in), or they switch it off (opt-out).
5. **Pages** — All pages except the ones ticked, or only the ticked pages. A person with the update right searches by keyword or title, uses **Tick all shown** / **Untick all shown**, then **Save**. A reader sees the settings, the search and the history; the tick buttons are not drawn, and the page checkboxes stay visible and disabled.

**Keep data for** sets retention in days (`0` = forever). Older events are removed by the daily retention job.

Screenshots of this screen (off with the warning, on with ticked pages, read-only, long titles) live under the task shots folder when the journey runs with `TPFWB_E2E_SHOTS`.

## Marking sections for clicks

In the page editor, open a section, unfold **Global fields** and turn on **Record clicks (activity tracking)** next to Debug. Clicks are recorded only when:

- participant activity is on,
- **Clicks on marked sections** is selected,
- the person is tracked for that page, and
- that section still has the mark in the **published** version the visit names.

Publish the page after you change the mark.

## Tracked groups

When **Who** is “Members of groups marked Track activity”, open each group and enable **Track activity of members**. Put consenting participants in those groups.

## What participants see

When personal choice is **opt-in** or **opt-out**, the profile page shows a switch whose labels come from the profile style fields `activity_share_label` and `activity_share_description`. When choice is **Always on**, there is no switch.

## Activity log and CSV

**Users → Activity log** (`/admin/activity/events`) lists events with filters (user, group, page, kind, client, from, to, include test users). The heading count is the server's total (`1 event` or `<n> events`). Kind and client are shown as words (`Page view`, `Click`, `Web`, `Mobile`). Started uses the admin date format. Visible time is in seconds with one decimal (`15.9 s`). User, page and section cells start with the number the **User id** and **Page id** filters take (`#38`, `#102`). **Export CSV** in the header downloads the same filters.

CSV header:

`event_id,user_public_id,kind,client_type,client_version,page_keyword,page_ref,section_id,started_at,ended_at,visible_ms,job_id,is_test`

Times are ISO 8601 UTC. The user timeline also shows activity lines (an eye for page views, a pointer for clicks).

## Retention and erase

Retention follows **Keep data for**. Erasing a user removes their activity events with the rest of their data.

## Web vs app

Each event stores `client_type` (`web` or `mobile`) from the client header. Use it to tell browser visits from the native app.

## What the data does and does not show

An event records the **page structure** shown: `page_ref` names the published version, so you can see which sections existed then. It does **not** record the personal values a participant saw (variables, bound data, conditions).

Events are judged when they arrive: a layer turned off, or a page the person can no longer see, drops events still queued. A visit open when the browser or app crashes is lost. Nothing is recorded while an admin impersonates the participant.

## Request log is not research activity

The operations request log is for debugging. Bodies of `POST /activity/events` are not kept there. Research activity comes only from `activity_events` / the Activity log and CSV.
