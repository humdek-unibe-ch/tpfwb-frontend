<!--
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
-->

# Users: find people and manage their accounts

Audience: Everyone who manages participants or staff in the TPF Workbench admin (non-technical).
Status: active.
Applies to: TPF Workbench admin, **Users & Access > Users**.
Last verified: 2026-12-29.
Source of truth: Observable behaviour of the admin in this frontend build.

You see the people your role may manage. A button that is missing needs a right you do not have.

## Find a person

1. Type a name, an e-mail or a code into the search on top of the table, and press Enter. The cross in the field clears it.
2. To narrow the list, click **Filters**, choose status, group or role, and click **Apply Filters**. The button shows how many filters are on. **Reset** clears the filters and the search.
3. Click a column name to sort by it. Click it again to turn the order around.

A reload, the Back button of the browser and **All users** on a timeline bring back the same list. Opening Users from the menu starts with a clean one. The text you search for stays in this browser tab; it is never part of the address.

**Columns** shows more about each person, for example the ID, the username or when they registered. The choice is kept on this device.

## Look at one person

Click the eye at the start of the row. The view shows the account, when the person registered and last signed in, their groups and roles, and what they receive. It is for reading only.

- Another eye shows that person at once.
- **Edit** opens the dialog to change the account, **Open timeline** everything planned and sent for the person.
- Esc or the cross closes the view. A click on **Filters** closes it too.

The next icons of a row are the timeline and Edit. The three dots hold what is needed less often: **History**, **Membership history**, **Send activation mail**, **Impersonate user**, **Block user**, **Clean user data** and **Delete user**. An action that is not possible for this person is grey and says why.

**Block user** asks first: the person is signed out everywhere and cannot sign in until you unblock them. The data is kept.

## Put people into a group

- **One person:** click **Edit**, open **User Groups**, choose the group and click **Update User**.
- **Several people:** tick them, click **Add to group**, choose the group and click **Add to group**. **Remove from group**, **Send activation** and **Delete** work the same way. The box beside "Actions" ticks everybody on the page.

A new search, filter, order or page clears the ticks.

## Add or import people

**Add User** creates one person. The language is filled with the default language of the site; mails to the person are sent in it.

**Import CSV** creates many. The file needs a first row with the columns `email,name,user_name,groups`; only the e-mail is required, and several groups are separated by semicolons.

1. Click **Import CSV**, choose the file and click **Import**.
2. When everything worked, the dialog closes. When rows failed, it stays open and names each one, for example "Row 5: Invalid email address". The other rows are imported already.
3. Correct the file, choose it again in the same dialog and click **Import**. People who are there already are skipped.

Imported people get no mail. To invite them, filter by the status **Imported**, tick them and click **Send activation**.

**Export** downloads the people the list shows now, with its search and filters, on all pages.

## Test participants

People marked as test participants are hidden at first. Beside the title the list says how many, for example "3 test users hidden", or "1 test user also matches" when your search would have found one. **Show** lists them. In **Filters**, **Test users** has **Hidden**, **Shown** and **Only test users**. The number beside the title and the export follow this choice.

In the list a test participant stands in a grey box with the word **Test**. When their clock runs ahead, it says by how much.

## On a phone

People stand below each other. The filters open with the button beside the search. The dots beside **Add User** hold **Select** (to tick people), **Sort**, **Columns**, **Import CSV** and **Export**. The dots of a person begin with **View** and **Timeline**.
