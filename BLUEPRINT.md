# Colicare — PROJECT BLUEPRINT

One file that takes Colicare from idea to build: **PRD → TRD → App Flow and Design → Backend Schema → Implementation Plan.**

- **Product:** Colicare
- **Type:** Mobile app (iOS + Android)
- **Stack:** Expo (React Native, TypeScript) + React Native Firebase (Auth, Firestore) + Cloudflare Worker (Google OAuth bridge)
- **Version:** 0.1
- **Last updated:** 2026-12-23
- **Status:** Approved

---

## G. Global Header

### G.1 Project Info

| Field | Value |
|---|---|
| Product name | Colicare |
| Type | Mobile app (personal pet health record manager) |
| Author | Chris |
| Version | 0.1 |
| Last updated | 2026-12-23 |
| Status | Approved |
| Repo root | `c:\Projects\coli` |
| Bundle / package | `com.colicare.app` (default, changeable before first store build) |
| URL scheme | `colicare://` |

### G.2 Assumptions Register

| # | Type | Item | Doc | Impact if wrong |
|---|---|---|---|---|
| A1 | Constraint | Expo SDK 58 + React Native 0.88 + TypeScript 6, same major set as Syncore. | TRD | Dependency upgrade work |
| A2 | Constraint | Data and auth use **React Native Firebase** native SDK (`@react-native-firebase/app`, `/auth`, `/firestore`), not the Firebase JS SDK. Development needs a dev build (no Expo Go). | TRD 2.4 | Offline cache would not survive app restart (FAIL-1) |
| A3 | Constraint | Firebase Spark plan only: no billing, no Cloud Functions, no Firebase Storage. | TRD 5.5 | Free-tier setup breaks |
| A4 | Constraint | Worker is Cloudflare Workers Free + KV Free, auth routes only. | TRD 2.7 | Google sign-in unavailable |
| A5 | Constraint | Product name Colicare in UI, app config, Worker pages, copy. | All | Wrong branding |
| A6 | Constraint | Palette and login look come from `C:\Users\chris\Downloads\pet care.html`. Light theme only in v1. | Doc 3 Part B | Visual mismatch |
| A7 | Constraint | Two furparents per dog total: creator + 1 co-parent. | PRD FR-18..20 | Sharing rules and limits change |
| A8 | Constraint | Invite code: 10 characters, alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, 24 h expiry, single use. | TRD 4.1 | Security and rules change |
| A9 | Constraint | Offline conflict policy: last write wins. Partial writes send only changed fields. | TRD 3.1 | Merge behaviour changes |
| A10 | Constraint | Date-only values stored as `YYYY-MM-DD` strings. Audit fields are Firestore Timestamps. | Doc 4 | Time-zone bugs |
| A11 | Constraint | Pet photo stored as compressed JPEG data URL in the pet document (max 512 px, 600,000 chars). | TRD 3.6 | Document size risk |
| A12 | Constraint | Weight stored in kg (number). Display in kg or lb per user setting. | Doc 4 | Unit conversion bugs |
| A13 | Assumption | Default preventive intervals: vaccine 12 months, deworming 3 months, tick & flea 1 month. Editable per record. | Doc 4 | Wrong next due dates |
| A14 | Assumption | Reminders are local notifications at 09:00 device time on the due date. No server push. | TRD 3.7 | Missed reminders |
| A15 | Assumption | Max 10 dogs per account, 500 records per dog. Soft design targets. | TRD 5.5 | Query fan-out grows |
| A16 | Constraint | No analytics, ads, or third-party trackers in v1. | PRD NFR-7 | Privacy posture changes |
| A17 | Assumption | Account deletion and data export are out of v1. Dog delete is soft delete. | PRD 1.4 | Orphaned data remains |
| A18 | Assumption | iOS builds need macOS or EAS Build. Android dev build runs locally on Windows. No store publishing in v1. | TRD 5.3 | Release plan changes |
| A19 | Assumption | English only. Weights in kg or lb. | PRD 1.4 | Localization work |
| A20 | Assumption | Any member edits records. Only creator (owner) removes the co-parent or deletes the dog. | PRD FR-20 | Permission changes |
| A21 | Constraint | Error, validation, and auth-flow *logic* come from the Syncore repo (`Mr-Dbina/syncore`), adapted to React Native Firebase API. | TRD 2.4 | Rewritten auth code |
| A22 | Constraint | Microsoft/Google sign-in via share sheet: share message through system share sheet (SMS, Gmail, any app). | PRD FR-18 | Share behaviour changes |

### G.3 Glossary

| Term | Meaning |
|---|---|
| Furparent | A signed-in owner of a Colicare account. |
| Owner / creator | The furparent who created the dog. Can invite, remove co-parent, delete dog. |
| Co-parent | The one other furparent who joined by invite code. Same record rights as owner. |
| Pet | A dog profile with basics and health records. |
| Card / coat | Home screen credit-card-style dog card; coat is its gradient theme. |
| Preventive care | Vaccine, deworming, tick & flea records with done date and next due date. |
| Coming up | List of next due dates across all dogs, overdue first. |
| Visit | Record of kind `hospital`, `emergency`, or `grooming`. |
| Medicine response | What a medicine was and what it did, recorded per medicine on a visit. |
| Mark done | Action that logs today's preventive care and computes the next due date. |
| Invite code | 10-character single-use code that joins a co-parent to a dog. 24 h expiry. |
| Soft delete | Dog is hidden (`deletedAt` set); records stay in Firestore; no hard delete in v1. |
| Pending write | Offline change queued by Firestore until the server confirms it. |

---

# DOC 1: PRODUCT REQUIREMENTS DOCUMENT (PRD)

## 1. Overview

### 1.1 Product Summary

Colicare is a personal mobile app that remembers a dog's health records. Furparents keep one card per dog with basics (photo, breed, sex, birthday, weight) and open a medical records page: preventive care, grooming, emergency and hospital visits, lab results, and weight. Two furparents can share one dog with an invite code. The app works offline from a cache on the phone and syncs when back online. It is not clinic or business software: there are no staff accounts, billing, inventory, or appointment calendars.

### 1.2 Problem Statement

- **Current situation:** vaccine cards, receipts, lab printouts, and chat messages are scattered. Owners forget when deworming or tick/flea treatment is due.
- **Pain points:** no single place per dog; emergency details (which doctor, which medicine, what it did) get lost; co-parents ask each other for records.
- **Why now:** the app is for personal use and sharing between two furparents. Records matter most when the owner is stressed or offline at a clinic.

### 1.3 Target Users

| Persona | Description | Main need | Tech comfort |
|---|---|---|---|
| Primary: furparent | Dog owner, 1–5 dogs, personal phone | See what is due and find any record fast, even offline | Medium |
| Secondary: co-parent | Partner, family member, or co-owner invited to one dog | Same records on their own phone, add and edit | Medium |
| Admin | None. No admin console or support role in v1. | N/A | N/A |

### 1.4 Scope

**In scope (v1):**

- Email/password account, Google sign-in, password reset, persistent session, offline entry.
- Stacked dog cards on Home, two furparents per dog via invite code.
- Dog basics: photo, name, breed, sex, birth date, color, microchip, sterilized, allergies, conditions, vet, insurance, notes.
- Preventive care: vaccine (named), deworming, tick & flea, with last done, next due, Mark done.
- Visits: hospital, emergency (doctor, what happened, treatment, medicines and response), grooming (last groom, services, next groom).
- Lab results, weight entries with chart and trend, Records timeline with filters, Home tiles.
- Local due-date reminders, kg/lb setting, offline banner, sign-out guard.

**Out of scope (not in v1):**

- Clinics, staff roles, admin panel, billing, payments, subscriptions, invoices.
- Store publishing, push notifications from a server, chat, photo albums, file attachments on labs.
- More than 2 furparents per dog. Transfer of ownership.
- Account deletion, data export, hard delete and purge, data import from other apps.
- Dark theme, languages other than English, tablet layout, web app.

### 1.5 Platform and Tech Context

- **Platform:** native mobile app for Android and iOS, portrait phones, from one Expo codebase.
- **Stack (approved in intake):** Expo + React Native + TypeScript + Expo Router; Firebase Auth; Cloud Firestore; Cloudflare Worker for the Google OAuth bridge.
- **Correction to earlier picks, recorded as A2:** the Firebase **JS SDK** on React Native has **no disk cache** (no IndexedDB). Offline reads and queued writes would die on app restart. To keep the approved Firebase backend and real offline storage, data and auth use **React Native Firebase** native modules. Development moves from Expo Go to a dev build (`npx expo run:android`). Syncore's auth *logic* (validation, error mapping, Worker bridge, screen flow) is reused, rewritten to RNFirebase calls.
- **Rejected libraries:** Firebase JS SDK (`firebase`) — no persistent cache on React Native; Supabase — discards Syncore auth and adds a new backend; Firestore + hand-written SQLite sync — two stores and conflict code; proprietary BaaS — lock-in.
- **Existing code or services:** Syncore repo (`https://github.com/Mr-Dbina/syncore`): auth screens, validation, error mapping, Google bridge, Worker auth routes, test setup. Login mockup: `C:\Users\chris\Downloads\pet care.html`.
- **Hosting / deployment:** Firebase project (Spark), Cloudflare Worker (free). Apps run from dev builds in v1.
- **Users at launch:** 2–10 personal accounts. Growth target: 1,000 accounts in 12 months (NFR-4).

### 1.6 Assumptions and Open Questions

All recorded in G.2. No open questions.

### 1.7 Glossary

See G.3.

---

## 2. Goals and Objectives

### 2.1 Product Goal

One furparent, or two co-parents, can open Colicare at a vet or emergency clinic, even offline, and see every dog's due dates and full health history in under 10 seconds.

### 2.2 Objectives

| ID | Objective | Measure | Target |
|---|---|---|---|
| OBJ-1 | Fast access to due dates | Steps from cold launch to Home card deck | 0 taps after sign-in; Home is the first tab |
| OBJ-2 | Records complete | P0 record types with add + edit + list | 7 of 7 (preventive, emergency, hospital, grooming, lab, weight, basics) |
| OBJ-3 | Offline works after restart | Cold launch in airplane mode with synced cache | Home, cards, records visible; new record queued and synced later |
| OBJ-4 | Sharing works | Second account joins by code and edits a record the owner sees | Passes in manual 2-account test |
| OBJ-5 | Reminders | Local notification scheduled on due date at 09:00 | Fires in manual device test |
| OBJ-6 | Free tier | Monthly hosting and backend cost | $0 |

### 2.3 Non-Goals

- Replace veterinary advice, diagnosis, or dosage guidance.
- Manage a clinic, multiple staff, or payments.
- Sync in real time while both owners edit the same field offline; last write wins (A9).
- Store the species of a pet. Any pet can be added and the UI copy says pet, but there is no species field. This document still says dog where it was written before that change.

### 2.4 Priorities

1. Correct records and offline durability for one furparent.
2. Co-parent sharing limited to 2 furparents.
3. Fast, readable UI matching the approved look.
4. Reminders and small conveniences.

---

## 3. Requirements

### 3.1 User Stories

Formats: P0 = must have for v1, P1 = should have.

#### Epic A: Account and session

**US-1 (P0):** As a furparent, I want to create an account and sign in with email, so my dogs' records are tied to me.
- Acceptance: valid email + password (8–128 chars) registers, sets display name, lands on Home; wrong password shows inline banner; account existence never revealed by reset.
- Edge cases: offline → "You're offline" message; duplicate email at register → mapped message with sign-in path; whitespace and uppercase email normalized.

**US-2 (P0):** As a furparent, I want to sign in with Google, so I don't manage another password.
- Acceptance: Android dev build shows Google account picker (`GOOGLE_WEB_CLIENT_ID` set); otherwise Worker bridge opens browser and polls until complete or cancelled; busy state with Cancel; when not configured shows "Google sign-in isn't set up yet" and opens email form.
- Edge cases: cancel; timeout (20 s Firebase, 120 s bridge); network drop mid-poll; Google email collides with an existing email account → tell user to use email.

**US-3 (P0):** As a furparent, I want to reset my password by email.
- Acceptance: valid email → neutral "check your inbox" panel; offline or rate-limited → error banner; unknown email still shows neutral panel.
- Edge cases: invalid email; 24 h expiry handled by Firebase.

**US-4 (P0):** As a furparent, I want to stay signed in and open my records offline, so the app works at a clinic with no signal.
- Acceptance: after one online sign-in and sync, cold launch in airplane mode opens Home from cache; banner says "Offline. Changes save here and sync when you're back."; new and edited records persist across an app restart offline and sync when online; sign out with pending writes is blocked unless the user confirms the warning.
- Edge cases: first sign-in offline → fail with offline message; token expired offline → cached session still opens; sign-out confirmed while pending → warning says unsynced changes may be lost.

#### Epic B: Dogs and Home

**US-5 (P0):** As a furparent, I want to add and edit a dog's basics and photo, so its identity is clear on every card and record.
- Acceptance: required name (1–40); optional photo, breed, sex, birth date, color, microchip, sterilized, allergies, conditions, vet name and phone, insurance, notes; new dog gets a coat; creator is first member; show paired with owner member doc.
- Edge cases: photo > 600,000 chars after resize → recompress, then reject with message; invalid or future birth date rejected; missing name → inline error.

**US-6 (P0):** As a dog creator, I want to delete a dog, so it stops cluttering shared records.
- Acceptance: delete only for owner; confirmation names the dog and says records will be hidden; soft delete sets `deletedAt`; dog disappears from both furparents' decks on next sync.
- Edge cases: co-parent cannot see Delete; offline delete queues; canceled dialog does nothing.

**US-7 (P0):** As a furparent, I want Home to show my dogs as a stacked deck of cards, so I can switch dogs with one swipe.
- Acceptance: top card shows Colicare mark, photo, name, breed, sex, age (or birthday when age unknown), current weight; next cards peek behind; swipe or tap peek brings one forward; tap front card opens Medical records; 0 dogs → empty state with "Add your first dog".
- Edge cases: one dog → no swipe; four or more dogs → only next two peek; missing photo → paw monogram; unknown birth date → "Age unknown"; no weight yet → "No weight yet".

**US-8 (P0):** As a furparent, I want one Coming up list across all dogs, so I know what is due next.
- Acceptance: lists next due per pet and preventive type (each vaccine by name) plus next groom when set; preventive care before grooming, then overdue first, then soonest; each item is a checklist card with `<dog names> - <care>`, the due date below, and a checkbox; dogs with the same care on the same date share one card; "See all" opens Records with filter; all items are shown.
- Edge cases: none due → "Nothing due. Enjoy the cuddles."; after Mark done the row updates at once.

#### Epic C: Health records

**US-9 (P0):** As a furparent, I want to record preventive care with a next due date, so Due dates come automatically.
- Acceptance: type vaccine | deworming | tick_flea; vaccine requires name; done date (not future); interval prefilled 12/3/1 months, editable 1–60; next due defaults to done + interval, editable, not before done date; note optional; saving updates last and next for that type.
- Edge cases: Jan 31 + 1 month → Feb 28/29; leap day + 12 months → Feb 28; multiple same-day records → latest `doneDate`, then latest `createdAt`, wins for last.

**US-10 (P0):** As a furparent, I want a Mark done action on preventive items, so logging today takes one tap.
- Acceptance: confirmation sheet prefilled today + same interval + computed next due; save creates a new record; old record stays in history.
- Edge cases: offline queues; double tap disabled while saving.

**US-11 (P0):** As a furparent, I want to record hospital visits, so I remember why we went and what was done.
- Acceptance: required date and reason; optional clinic, doctor, treatment/what was done, outcome, follow-up date, notes, medicines; appears in history sorted newest first.
- Edge cases: future visit date → allow today or past only; empty optional fields hidden in detail view.

**US-12 (P0):** As a furparent, I want to record emergency visits with the doctor and what each medicine did, so a past emergency like "ate something, mouth bubbled" is fully documented.
- Acceptance: kind `emergency`, red cross badge; required date (and optional time), what happened; optional hospital, doctor, symptoms, treatment, outcome, follow-up; medicines list (name required; dose, route, frequency, days, response optional). Example record: what happened "ate something, mouth bubbled", doctor named, medicine "X" with response "bubbles stopped in 20 minutes".
- Edge cases: 10 medicines max; adding a medicine without name → inline error; delete medicine row works before save.

**US-13 (P0):** As a furparent, I want to track grooming, so I know when my dog was last groomed and what was done.
- Acceptance: kind `grooming`; required date and at least one service or note; optional groomer, services (bath, haircut, nails, ears, other checked as fixed options: Bath, Haircut, Nails, Ears, Teeth), next groom date, notes; the latest grooming record shows as "Last groom" on the records page and as a Home tile.
- Edge cases: next groom earlier than groom date rejected; no grooming yet → "No grooms yet".

**US-14 (P0):** As a furparent, I want to keep lab results, so vet numbers stay with the dog.
- Acceptance: required date, test name; optional value, unit, reference range, note; list newest first; edit and delete available.
- Edge cases: non-numeric value like "<0.1" allowed as text; long values cut off in list, full in detail.

**US-15 (P0):** As a furparent, I want to log weight and see a trend, so I can spot gains or losses.
- Acceptance: required date and weight > 0, stored kg with 2 decimals; same-date entry updates the existing record after confirmation; records page shows line chart of last 12 entries plus latest weight; Home shows the latest weight per dog; display kg or lb per setting.
- Edge cases: 1 decimal lb, kg shown 2 decimals trimmed; single entry → dot only; unit switch does not change stored values.

**US-16 (P0):** As a furparent, I want one medical records page per dog, so everything sits in one place.
- Acceptance: sections in order Basics, Preventive care, Grooming, Emergency, Hospital visits, Lab results, Weight; each section shows history and an Add action; header shows photo, name, age/sex, latest weight, "Shared with" count; edit and delete per record; Back returns to previous tab.
- Edge cases: pet missing or forbidden → "This dog is no longer available" with link Home; offline shows cached data.

#### Epic D: Co-parent sharing (2 furparents max)

**US-17 (P0):** As a dog creator, I want to send an invite code, so the other furparent can open the same dog on their phone.
- Acceptance: Share sheet accessible from records page ("Shared with") when dog has 1 member; generates 10-char code valid 24 h if none active; shows code with expiry; "Send invite code" opens the system share sheet with message "Join <dog> on Colicare. Invite code: <CODE>. Expires in 24 h."; owner can revoke; after the co-parent joins, Send invite is disabled and shows "Shared with 1 of 2 furparents".
- Edge cases: offline → invite needs internet, show offline message; code collision → retry with new code; expired → generating a new one replaces the old.

**US-18 (P0):** As a furparent, I want to join a dog by entering its invite code, so both furparents see one set of records.
- Acceptance: entry from Dogs tab and Add sheet and first-run Home; input uppercased, spaces/dashes removed, must be 10 chars from alphabet; online only; success adds dog to deck and Records; second joiner rejected because limit is 2 furparents; owner sees member name updated on next snapshot.
- Edge cases: wrong, expired, used, revoked, own dog's code, already joined → clear error each; offline → "Joining needs internet"; 3rd furparent → "This dog already has 2 furparents".

**US-19 (P0):** As a dog creator, I want to remove the co-parent, so access ends.
- Acceptance: owner-only action with confirmation naming the co-parent; removes member doc and uid from pet; owner can send a new invite; removed co-parent's app drops the dog on the next sync and if it receives permission-denied, signs out and clears its Firestore cache.
- Edge cases: co-parent offline keeps cached copy until next sync; rules reject any access after removal; removal while offline queues.

#### Epic E: Timeline, reminders, settings

**US-20 (P1):** As a furparent, I want a Records timeline across all dogs, so I can filter by type.
- Acceptance: merged list newest first from preventive (done date), visits (date), labs (date), weights (date); chips All, Preventive, Hospital, Emergency, Grooming, Labs, Weight; each row shows dog, type, date, short summary; tap opens the dog's records page section.
- Edge cases: no records → empty state per filter; many records → sections render with basic windowing; deleted dog excluded.

**US-21 (P0):** As a furparent, I want Home tiles for recent Hospital visits, Emergency, Lab results, Grooming, and Weight trend, so each area is one tap away.
- Acceptance: 2×2 tiles show latest record across dogs (name + date + short line) or "None yet"; Weight trend full width with each dog's name and latest weight; tap tile opens Records with matching filter.
- Edge cases: no records → empty tile; soft-deleted dogs excluded.

**US-22 (P1):** As a furparent, I want local reminders on due dates, so I don't forget vaccines and treatments.
- Acceptance: toggle in Settings (default on) plus OS notification permission; schedules one notification at 09:00 device time for each preventive next due and next groom; identifiers are deterministic (`due_<petId>_<type>`, and `due_<petId>_vaccine_<name>` for each vaccine); rebuilt on app open, on returning to foreground, after any change to preventive/grooming data.
- Edge cases: permission denied → in-app note, no crash; date in past → no reminder for past date; Android 12+ exact alarms fall back to inexact when not allowed; user logs out → cancel all Colicare reminders.

**US-23 (P1):** As a furparent, I want to choose kg or lb, so weights read the way I think.
- Acceptance: Settings segmented kg | lb, default kg; all displays follow immediately; stored values stay kg.
- Edge cases: switching units never rewrites data.

### 3.2 Functional Requirements

| ID | Requirement | Priority | Stories |
|---|---|---|---|
| FR-1 | Email register, sign in, password reset with Syncore validation and error mapping. | P0 | US-1, US-3 |
| FR-2 | Google sign-in: Android native picker when configured, else Worker OAuth bridge with cancel and timeout. | P0 | US-2 |
| FR-3 | Session persists natively; signed-in user opens cached data offline. | P0 | US-4 |
| FR-4 | Sign out waits for pending writes; offline pending writes block sign out unless confirmed. | P0 | US-4 |
| FR-5 | Dog create/edit with basics, compressed photo, coat. | P0 | US-5 |
| FR-6 | Soft delete dog, owner only. | P0 | US-6 |
| FR-7 | Home dog card deck with swipe, peek, tap to open records. | P0 | US-7 |
| FR-8 | Coming up computes next due per pet/type, with each vaccine by name, + next groom, overdue first. | P0 | US-8 |
| FR-9 | Preventive records with interval defaults and `addMonths` due computation. | P0 | US-9 |
| FR-10 | Mark done creates a new preventive record. | P0 | US-10 |
| FR-11 | Visits CRUD for hospital, emergency, grooming with kind-specific validation. | P0 | US-11..13 |
| FR-12 | Medicines array on visits (max 10) with response field. | P0 | US-11, US-12 |
| FR-13 | Lab results CRUD. | P0 | US-14 |
| FR-14 | Weight CRUD, chart, kg/lb display. | P0 | US-15 |
| FR-15 | Medical records page per dog with fixed section order. | P0 | US-16 |
| FR-16 | Home tiles and latest weights. | P0 | US-21 |
| FR-17 | Records timeline with filters. | P1 | US-20 |
| FR-18 | Invite: create 10-char code, 24 h, single use, share sheet, revoke, resend. | P0 | US-17 |
| FR-19 | Join by code via online transaction; atomic seat use. | P0 | US-18 |
| FR-20 | Max 2 furparents per dog enforced in rules; owner removes co-parent. | P0 | US-18, US-19 |
| FR-21 | Local reminders rebuilt on launch, foreground, and data change. | P1 | US-22 |
| FR-22 | Settings: name, units, reminders toggle, sign out. | P1 | US-22, US-23 |
| FR-23 | Offline banner and queued-write behaviour surface. | P0 | US-4 |
| FR-24 | Photo resize and size cap before save. | P0 | US-5 |
| FR-25 | Permission-denied from sync forces sign out and cache clear. | P0 | US-19 |

### 3.3 Non-Functional Requirements

| ID | Category | Requirement | Target |
|---|---|---|---|
| NFR-1 | Performance | Warm launch to interactive Home from cache on mid-range Android | ≤ 2 s; tab switch ≤ 300 ms |
| NFR-2 | Security | Default-deny Firestore rules; 2-member cap, owner-only admin; no secrets in app bundle beyond public Firebase config; auth code 10 chars over 31-char alphabet | 100% rules tests pass |
| NFR-3 | Reliability | Offline writes survive app restart and sync later; no silent loss on sign-out; reminders rebuild | Manual airplane-mode script passes |
| NFR-4 | Scalability | 10 accounts launch, 1,000 after 12 months; ≤ 10 dogs/account; ≤ 500 records/dog; free tiers only | Spark/KV quotas not exceeded at target |
| NFR-5 | Accessibility | Contrast 4.5:1 body / 3:1 UI; labels on inputs, buttons, icons; 44×44 tap targets; text scale 200% without clipping critical values | Checklist in Doc 3 |
| NFR-6 | Compatibility | Android 8+ and iOS 15+, phones, portrait; Expo SDK 58 dev build | Manual device check |
| NFR-7 | Privacy | Store only account name/email and pet health data; no analytics, ads, or trackers; invites visible only by exact code to signed-in users | Code review + rules |
| NFR-8 | Maintainability | TypeScript strict, ESLint, Prettier, Jest unit/screen tests, rules tests | CI commands pass locally |

### 3.4 Data Requirements

**Entities:** User, Pet, PetMember, Invite, PreventiveRecord, Visit (hospital | emergency | grooming), LabResult, WeightEntry. Details in Doc 4.

- **Data sources:** user input. No third-party health APIs.
- **Retention and deletion:** dog delete is soft delete (A17). Account deletion, purge, export out of v1. Sign out clears local Firestore cache after pending writes flush.
- **Sensitive data:** owner email/name, pet health notes, doctor/clinic names. Stored in the user's Firebase project; protected by rules; device cache protected by OS app sandbox.

### 3.5 Integrations and APIs

| Service | Purpose | Required? | Notes |
|---|---|---|---|
| Firebase Auth (Spark) | Email/password, Google credential sign-in, password reset, sessions | Yes | Native SDK via RNFirebase |
| Cloud Firestore (Spark) | Shared database and offline cache | Yes | Native SDK, persistence on by default |
| Cloudflare Worker + KV | Google OAuth browser bridge; health route | Only for Google | Copy Syncore auth routes; `/oauth/google-auth/callback`, `/v1/auth/google/start`, `/v1/auth/google/status` |
| Google Cloud OAuth | Google sign-in client | Only for Google | Web client + Android client (package + SHA-1) |
| Expo Notifications | Local due-date reminders | Yes | Local only |
| System share sheet | Send invite code | Yes | Built into React Native `Share` |

### 3.6 Constraints and Dependencies

- **Technical:** React Native Firebase native modules mean dev builds, no Expo Go. Spark plan limits: 50k reads / 20k writes / 20k deletes per day, 1 GiB storage; Cloud Functions and Storage need billing, so neither is used.
- **Budget / time:** $0 hosting. Store fees ($25 Play, $99/yr Apple) out of v1.
- **Dependencies:** Firebase project and config files (`google-services.json`, `GoogleService-Info.plist`), Cloudflare account + KV, Google OAuth client (optional for email-only start), Android Studio/Xcode or EAS for builds, JDK 21+ for Firestore emulator tests.

### 3.7 Build Order

1. Foundation, config, theme tokens, test tooling.
2. Firebase project, Worker, rules and rules tests.
3. Auth screens and session.
4. Data layer: paths, validators, due-date logic, mutations, invite logic.
5. Design system, navigation shell.
6. Home (deck, Coming up, tiles, latest weights).
7. Medical records page and record forms.
8. Invite, join, remove co-parent.
9. Records timeline, Add sheet, Settings, reminders.
10. Hardening: offline run, sign-out guard, permission-denied handling, accessibility, full verification.

---

## 4. User Experience

### 4.1 UX Principles

1. **One glance per dog.** Home answers "what is due" before any tap.
2. **Thumb first.** Primary actions sit in the lower half; tap targets ≥ 44 px.
3. **Warm paper, quiet chrome.** Cream surfaces, charcoal buttons, red only for medical signal.
4. **Records never block.** Saving offline is normal and never shows a spinner error.
5. **Plain words.** "What happened", "Medicines", "What it did", not clinical jargon.

### 4.2 Information Architecture

```
Auth (no tab bar)
├── Sign in            /sign-in
├── Create account     /register
└── Forgot password    /forgot-password

Signed in (pill bottom bar: Home, Dogs, +, Records, Settings)
├── Home               /home
│   └── (card tap) → Medical records
├── Dogs               /dogs
│   ├── Add dog        /pets/new
│   ├── Join with code /join
│   └── (tap dog) → Medical records
├── Add (+)            bottom sheet → actions
├── Records            /records  (chips filter)
│   └── (row tap) → Medical records (section)
└── Settings           /settings
    └── account, units, reminders, sign out

Medical records (stack, tab bar hidden, Back returns to tab)
└── /pets/[petId]/records
    ├── Edit basics    /pets/[petId]/edit
    ├── Share/open     sheet: invite code, co-parent, remove, delete dog
    └── Forms          bottom sheets: preventive, visit, lab, weight
```

**Navigation:** bottom floating pill bar with 5 slots: Home, Dogs, **+**, Records, Settings. Active item gets a dark pill with white icon and label (image reference), inactive items muted. Center **+** opens the Add bottom sheet. Tab bar hidden on auth screens, Medical records, and full-screen forms.

### 4.3 Key User Flows

**FLOW-1: Register or sign in**

1. Signed-out launch shows Sign in scene from `pet care.html`.
2. User taps Continue with Google, or Use email instead → fills email/password → Log in. New user taps Create an account → register.
3. System validates, signs in, ensures `users/{uid}` profile (display name, email), lands on Home.
4. First run with no dogs shows empty state + Add dog + Join with code.
- Success: Home shows dogs or empty state.
- Failures: invalid field → inline error; offline → banner; wrong password → mapped banner; Google not configured → message and email form opens.

**FLOW-2: Offline launch and edit**

1. Airplane mode. App opens; native auth state restores; Firestore listeners serve cached pets/records.
2. Offline banner shows; user adds a weight entry or emergency visit; saved locally and appears at once.
3. App closed and reopened offline; entry still there.
4. Back online; Firestore pushes queued writes; banner hides; other furparent sees the record.

**FLOW-3: Add dog then open its records**

1. Home empty state or Dogs → Add dog.
2. Fill Name (required), photo (optional), breed, sex, birth date, color, microchip, sterilized, allergies, conditions, vet, insurance, notes, pick coat.
3. Save; bottom sheet closes; Home deck shows the new card on top.
4. Tap card → Medical records page with Basics and empty sections.

**FLOW-4: Preventive care due and Mark done**

1. Home Coming up shows "today · Papu · Vaccine"; card status shows due.
2. Tap row → records page Preventive section (or open Mark done from row via its action).
3. Mark done sheet shows done date today, editable interval, computed next due.
4. Save → new record; last/next update; Coming up row changes; local reminders rebuilt.

**FLOW-5: Record an emergency**

1. Add (+) → Emergency (or records page Emergency → Add).
2. Date (default today), time optional, What happened (required), Hospital, Doctor, Symptoms, Treatment/What was done, Outcome, Follow-up, Notes.
3. Add medicine rows: name, dose, how given (oral/injection/topical/other), frequency, days, What it did (response).
4. Save → red cross entry at top of Emergency; appears in Records timeline filter Emergency; works offline.

**FLOW-6: Co-parent invite and join**

1. Owner opens dog records → Shared with → Send invite code.
2. App creates `invites/{code}` (online) with 24 h expiry; sheet shows code; Send invite opens share sheet with message containing dog name and code.
3. Other furparent signs in on their phone → Join with code → enters code → Join.
4. Online transaction: reads invite (active, unexpired), updates pet `memberUids` 1→2, creates member doc, marks invite `used`.
5. Dog appears on joiner's Home deck. Owner sees "Shared with 1 of 2 furparents" and Send invite is disabled.
- Failures: bad/expired/used code → specific messages; third furparent → limit message enforced by rules; offline → "Joining needs internet".
- Owner can revoke an unused code, or remove the co-parent (then send a new code).

**FLOW-7: Remove co-parent and revoke access**

1. Owner opens Share sheet → Remove beside co-parent → confirmation names them.
2. Online or queued batch: delete member doc, set `pet.memberUids` to `[ownerUid]`.
3. Co-parent's app on next sync gets permission-denied or listener removal; removed member is signed out and Firestore cache cleared; dog gone.

**FLOW-8: Sign out with pending writes**

1. Settings → Sign out.
2. App waits up to 3 s for pending writes. Clean → sign out, cancel reminders, terminate + clear Firestore cache.
3. Pending or offline → dialog: "Some changes haven't synced yet. Sign out anyway? They may be lost." Cancel keeps session. Confirm signs out with same cleanup.

### 4.4 Screen Specifications (summary; details in Doc 3)

Full screen specs with elements, states, validation, and copy are in Doc 3 Part A Section 6. Screen IDs: SCR-01..SCR-22.

### 4.5 Visual and Interaction Guidelines

- Style: warm paper, charcoal ink, credit-card dog cards with soft gradients, pill buttons with 5 px solid bottom shadow, Nunito.
- Colors: tokens in Doc 3 Part B Section 2. Signal red (`#D14D56`) only for medical cross, overdue badges, emergency. No decorative gradients outside dog coats and login background glow.
- Typography: Nunito 500/700/900.
- Motion: 150–250 ms ease-out; deck swipe springs back; dog art breathe and heart burst on login only. Respect reduced motion.
- Light only (A6).

### 4.6 Content and Copy

- Voice: warm, simple, active. "What happened", "What it did", "Send invite code", "Mark done".
- Sentence case. Errors say what happened and the next step.
- Key strings are listed in Doc 3 Part B Section 11.

### 4.7 Accessibility and Responsiveness

- Portrait phones; test at 360×640 and 390×844, text scale 200%.
- All interactive elements ≥ 44×44 pt, accessible labels, hints on icon-only buttons.
- Never color alone: status = color + icon/text (e.g. "Overdue" label with red badge).
- Charts have text summaries (latest, change, date range).

---

## 5. Success Metrics

### 5.1 North Star Metric

Records a furparent can retrieve or add offline, without error, measured in the manual test script. No telemetry in v1 (A16).

### 5.2 Metrics Table

| ID | Metric | Definition | Baseline | Target | Measured by | Timeframe |
|---|---|---|---|---|---|---|
| M-1 | Activation | New account has ≥ 1 dog and ≥ 1 record | n/a | 100% of test accounts | Manual script | Launch |
| M-2 | Offline success | Offline cold launch shows cached data; queued write syncs | 0 | All 3 scenarios pass | Manual script | Launch |
| M-3 | Sharing success | Invite + join + edit visible on both accounts | 0 | Pass | Manual 2-account test | Launch |
| M-4 | Test health | Unit/screen/rules tests passing | 0 | 100% | Jest + emulator | Every phase |
| M-5 | Performance | Warm cached launch | TBD on device | ≤ 2 s | Stopwatch on device | Launch |

### 5.3 Launch Criteria (v1 done)

- [ ] Every P0 story meets acceptance criteria.
- [ ] Rules tests pass: access, 2-member cap, invite expiry/single use, owner-only actions.
- [ ] Offline, sign-out guard, invite/join/remove tested on two devices/accounts.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` pass.
- [ ] No secrets committed. `.env.example` lists every public variable.
- [ ] README setup steps work from a clean clone.

### 5.4 Measurement Plan

- Tracking: none in v1. Verification via seeded test accounts and GL-2 manual scripts.
- Review cadence: after each phase gate and once before personal use.

### 5.5 Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Firebase JS SDK has no disk cache on RN | Certain if used | Offline lost after restart | Use React Native Firebase native SDK (A2) |
| Dev builds add setup friction | Medium | Slower start | Android local dev build first; iOS via EAS later |
| Offline edits collide | Medium | One edit overwritten | Partial-field writes; "Edited by" line; accepted by user |
| Removed co-parent keeps offline cache | Medium | Privacy | Permission-denied → sign out + clear persistence (FAIL-6) |
| Reminder drift after co-parent edit | Medium | Late reminder | Rebuild reminders on launch, foreground, data change |
| Photo blows 1 MiB doc limit | Low | Save fails | Resize + char cap + validation (FAIL-4) |
| Google sign-in config burden | Medium | No Google button | Email works independently; gated message |
| Spark quota / no managed backup | Low | Pause or data loss | Small personal use; document limitation |

---

# DOC 2: TECHNICAL REQUIREMENTS DOCUMENT (TRD)

## 1. Technical Overview

### 1.1 Summary

Colicare is an Expo (React Native + TypeScript) app for iOS and Android. Authentication and data use React Native Firebase native modules: Firebase Auth for identity, Cloud Firestore for shared data with built-in on-disk cache and queued writes. A small Cloudflare Worker exists only to bridge Google OAuth for sign-in; there is no custom application server. Everything else — records, sharing rules, reminders — is client code plus Firestore Security Rules.

### 1.2 Technical Goals

| ID | Goal | Source | Measurable target |
|---|---|---|---|
| TR-1 | True offline cache | NFR-3 | Cold launch offline after first sync shows all cached pets/records |
| TR-2 | Queued offline writes survive restart | NFR-3 | Offline record saved, app force-closed, reopened offline → record still shown |
| TR-3 | Rules enforce privacy and 2-parent cap | NFR-2 | Emulator rules tests: outsider, 3rd member, expired/used invite, non-owner admin all denied |
| TR-4 | Fast cached launch | NFR-1 | Home interactive ≤ 2 s warm on mid-range Android |
| TR-5 | Free tier | A3, A4 | $0 monthly; no Blaze features |
| TR-6 | Replaceable auth logic | A21 | Auth validation and error mapping unit tests ported from Syncore |

### 1.3 Scope

- **Technically in scope:** Expo app with dev build, RNFirebase app/auth/firestore, local notifications, photo picker/manipulator, SVG charts, Cloudflare Worker auth routes, Firestore rules/indexes/tests, Jest test suite.
- **Technically out of scope:** server API for records, Cloud Functions, Firebase Storage, App Check, Crashlytics, analytics, web support, CI/CD to stores.

### 1.4 Assumptions

See G.2 (A1–A22).

### 1.5 Glossary

See G.3.

---

## 2. Architecture and Stack

### 2.1 Architecture Style

Local-first mobile client with a managed backend (Firebase). The device's native Firestore cache is the read source when offline and the queue for writes; Firestore server is the source of truth when online. Security and membership limits live in Firestore Security Rules, not in client code. One stateless Worker handles the Google OAuth browser handshake.

### 2.2 System Diagram

```
┌────────────────────────── Colicare app (Expo dev build) ──────────────────────────┐
│  expo-router screens / features                                                    │
│  RNFirebase Auth  ──────► session persisted by native SDK                         │
│  RNFirebase Firestore ──► native disk cache (offline reads + queued writes)        │
│  expo-notifications (local due-date reminders)                                     │
│  share sheet (invite message)                                                      │
└───────────┬───────────────────────────┬───────────────────────────┬───────────────┘
            │ HTTPS (Auth)              │ HTTPS (Firestore)         │ HTTPS fetch
            ▼                           ▼                           ▼
   [Firebase Auth]             [Cloud Firestore]          [Cloudflare Worker + KV]
   email, Google cred,         rules + indexes            /v1/auth/google/start
   reset, tokens               users/pets/invites/...     /oauth/google-auth/callback
                                                          /v1/auth/google/status
                                                                  │ OAuth code/token
                                                                  ▼
                                                             [Google OAuth]
```

### 2.3 Components

| Component | Responsibility | Talks to | Related IDs |
|---|---|---|---|
| Expo app shell | Routing, tabs, theme, screens | Auth, Firestore, notifications, Worker | All FR |
| Auth module | Email/Google sign-in, register, reset, session, sign-out cleanup | Firebase Auth, Worker, Firestore | FR-1..4 |
| Data module | Typed paths, converters, validators, mutations, listeners, invite transactions | Firestore | FR-5..20 |
| Rules layer | Access control, member cap, invite lifecycle, soft delete visibility | Firestore server | FR-6, 18..20, 25 |
| Cloudflare Worker | Google OAuth state in KV, token exchange, ID token return; health | Google, KV | FR-2 |
| Reminder module | Build/cancel local notifications from due dates | expo-notifications, data module | FR-21 |
| Share module | Format invite message, open system share sheet | RN Share | FR-18 |
| Tests | Unit, screen, rules tests | Jest, emulator | NFR-8 |

### 2.4 Tech Stack Decisions

- **Option chosen:** Firebase Auth + Firestore with React Native Firebase native SDK (approved backend, corrected client library per A2).
- **Decided by:** User chose option 1 (Firebase + Firestore offline cache). Client library corrected by builder and disclosed: JS SDK cannot cache to disk on React Native.
- **Budget ceiling:** $0 (Spark + Workers Free).

| Layer | Choice | Why | Rejected alternative (and why) | Chosen by |
|---|---|---|---|---|
| Language | TypeScript 6 strict | Matches Syncore; safe refactors | JavaScript (no types) | AI (A1) |
| App framework | Expo SDK 58, React Native 0.88, Expo Router 58 | Same set as Syncore; file-based routing; native modules via config plugins | Bare React Native CLI (extra setup) | AI (A1) |
| Auth SDK | `@react-native-firebase/auth` | Native session persistence; credential sign-in works offline state | Firebase JS SDK auth (needs polyfill, pairs with cache-less Firestore) | AI (A2) |
| Database SDK | `@react-native-firebase/firestore` | Native disk persistence, queued writes, listeners, `waitForPendingWrites`, `clearPersistence` | Firebase JS SDK (no disk cache on RN); SQLite + custom sync (more code) | AI (A2) |
| Backend | Firebase Auth + Cloud Firestore, Spark | Managed, free, rules-based sharing | Supabase (new backend, drops Syncore logic); custom API (ops cost) | User |
| Google sign-in | Android native `@react-native-google-signin/google-signin`; browser bridge via Cloudflare Worker for others | Same logic as Syncore | expo-auth-session only (changes approved flow) | User + AI |
| Worker | Cloudflare Worker (Hono) + KV Free, auth routes only | Copy Syncore `googleAuth` bridge; free | Firebase Functions (needs Blaze) | User |
| Hosting/runtime | None for app code; Firebase + Cloudflare for services | $0 | Vercel etc. (no server needed) | AI |
| Build | Expo prebuild + `expo run:android`; EAS dev build for iOS | Native Firebase needs dev builds | Expo Go (cannot load RNFirebase) | AI (A2, A18) |
| Package manager | npm | Matches Syncore | pnpm/yarn (no benefit here) | AI |
| Testing | Jest (`jest-expo`), `@testing-library/react-native`, Firebase emulator + `@firebase/rules-unit-testing` | Same as Syncore; rules need emulator | Manual only (no rules safety) | AI |
| Background jobs | None | All logic on device | Cloud Functions (Blaze only) | AI |
| Push | None; local notifications via `expo-notifications` | No server, $0 | FCM server push (needs functions) | AI |
| File storage | None; compressed photo data URL inside pet doc | Spark has no Storage | Firebase Storage (needs billing) | AI (A11) |
| Charts | `react-native-svg` (already in Syncore) | One small polyline chart, no chart dependency | Victory/chart-kit (extra dependency) | AI |
| Share | React Native `Share` API | Built in; opens SMS, Gmail, any app | Linking to `sms:`/`mailto:` only (no share sheet) | AI (A22) |
| Photo | `expo-image-picker` + `expo-image-manipulator` + `expo-image` | Resize, compress, render | Upload original (doc limit) | AI |
| Dates | In-app `CalendarDialog` and `TimeDialog` | Match the app's theme, no native code | `@react-native-community/datetimepicker` (used until Phase 8 Step 4) | User |
| Random | `expo-crypto` | Crypto-strong code bytes | `Math.random` (guessable) | AI |

**Option comparison (record):**

| Option | Verdict | Reason |
|---|---|---|
| Firebase Auth + Firestore, RNFirebase native SDK | Chosen | Real disk cache + queued writes; native session; rules; free |
| Firebase JS SDK | Rejected | No on-disk Firestore cache on RN (FAIL-1) |
| Firebase + SQLite custom sync | Rejected | Hand-written sync/conflict engine, two stores |
| Supabase + SQLite | Rejected | Drops Syncore auth logic, still needs sync engine |

### 2.5 Project Structure

```
coli/
├── src/
│   ├── app/                    Expo Router routes
│   │   ├── _layout.tsx         Root providers + auth gate
│   │   ├── (auth)/             sign-in, register, forgot-password
│   │   └── (app)/              home, dogs, records, settings, pets/[petId], join
│   ├── components/             Shared UI: PillButton, DogCard, BottomSheet, charts
│   ├── features/
│   │   ├── auth/               AuthProvider, validation, googleBridge, nativeGoogle
│   │   ├── pets/               pet CRUD, validators, coat themes, photo pipeline
│   │   ├── records/            preventive, visits, labs, weights: logic + forms
│   │   ├── owners/             invite create/redeem/revoke, member list
│   │   └── reminders/          local notification scheduler
│   ├── lib/                    config, firebase, errors, copy, dates, ids, units
│   └── theme/                  tokens, typography, useTheme, contrast helper
├── assets/                     dog art, google-g, notification-icon, fonts via package
├── worker/                     Cloudflare Worker (auth routes only) + tests
├── firebase/                   firestore.rules, firestore.indexes.json, tests, seed
├── docs/                       BLUEPRINT.md and later plans/reviews
├── .env.example
├── app.config.ts
├── package.json
└── README.md
```

- `src/app/` route files only; screen bodies live in `features/*` or feature components.
- `src/lib/firebase.ts` is the single place RNFirebase instances are imported.
- `firebase/` holds deployable rules/indexes and their tests so rules changes ship with tests.

### 2.6 Coding Conventions

- **Naming:** files kebab-case except React components PascalCase; hooks `useX`; Firestore paths in `src/lib/paths.ts`; IDs generated by Firestore (`addDoc`/`doc(collection)`).
- **Formatting / linting:** ESLint (`eslint-config-expo`) + Prettier (printWidth 120, singleQuote, trailing commas as in Syncore `.prettierrc`).
- **Error handling:** feature functions throw `AppError` with stable `code`, user message, `retryable`; Firestore/Firebase errors mapped in `src/lib/errors.ts`; screens catch and show banner/inline copy; never swallow writes.
- **Logging:** `console.warn/error` only in `__DEV__`; never log email, notes, or tokens in production builds.
- **Config and secrets:** public Firebase config + Worker URL in `EXPO_PUBLIC_*` env read by `src/lib/config.ts` (fails fast naming first missing variable). Worker secrets via `wrangler secret put`. `google-services.json` and `GoogleService-Info.plist` are gitignored and supplied per machine/EAS. No secret is ever an `EXPO_PUBLIC_*` value.
- **Date logic:** pure functions in `src/lib/dates.ts`; date-only values are `YYYY-MM-DD` local calendar strings, never UTC timestamps.
- **Writes:** use partial-field updates; include `updatedBy`, `updatedByName`, `updatedAt: serverTimestamp()`.
- **Git:** Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`); one logical change per commit.

### 2.7 Third-Party Services and Dependencies

| Service / Library | Purpose | Required? | Cost / limits | Fallback |
|---|---|---|---|---|
| Firebase Auth | Accounts and sessions | Yes | Spark free; generous daily limits | None |
| Cloud Firestore | Data + native offline cache | Yes | Spark: 50k reads, 20k writes, 20k deletes/day; 1 GiB storage | None |
| Cloudflare Worker + KV | Google OAuth bridge | Only Google sign-in | Free tier: 100k requests/day, KV 1k writes/day | Email login works |
| Google OAuth | Google identity | Only Google sign-in | Free | Email login works |
| `@react-native-firebase/*` | Native SDK | Yes | Free | None |
| `firebase` (dev/rules tests) | Emulator rules tests + seed | Dev only | Free | None |
| `expo-notifications` | Local reminders | Yes | Free | Due list in app still shows dates |
| `expo-image-picker`, `expo-image-manipulator`, `expo-image` | Dog photo | Yes | Free | Monogram card |
| `expo-crypto` | Invite code randomness | Yes | Free | None |
| `expo-clipboard` | Copy invite code to clipboard | Yes | Free | Share sheet code message still works |
| `expo-google-fonts/nunito` | Type | Yes | Free | System font fallback |
| `react-native-svg` | Charts | Yes | Free | List of weights |
| `@react-native-community/datetimepicker` | Date/time input | Yes | Free | None |
| `@react-native-google-signin/google-signin` | Android native Google picker | Google only | Free | Worker browser bridge |

### 2.8 Architecture Decision Records

| ID | Decision | Context | Consequence |
|---|---|---|---|
| ADR-1 | Use React Native Firebase native modules instead of Firebase JS SDK | JS SDK Firestore has no disk persistence on React Native | Dev builds required; auth code adapted from Syncore; true offline cache |
| ADR-2 | No custom backend; Firestore rules own authorization | Personal app, $0 budget | Rules must be tested with emulator; no server-side rate control for invite GET |
| ADR-3 | Max 2 furparents enforced by `pet.memberUids` length and invite join transaction | User limit | Join needs online transaction; 3rd join denied by rules |
| ADR-4 | Date-only fields are `YYYY-MM-DD` strings | Due dates and birthdays must not shift across time zones | No range-by-timestamp queries on those fields; sort in JS |
| ADR-5 | Photo as compressed base64 data URL in pet doc | No Storage on Spark | Pet doc limit 1 MiB; keep under 600k chars; no image CDN |
| ADR-6 | Home loads all pets via `array-contains` query, then subcollection listeners per pet | Firestore has no cross-pet collection-group rule for subcollections | Read cost scales with pets × listeners; capped at ~10 dogs |
| ADR-7 | Soft delete for dogs | Subcollection cascade is not atomic and cleanup can fail offline | Hidden data remains in Firestore; purge out of scope |
| ADR-8 | Partial writes for edits; last write wins per field | Offline editing by 2 parents | Different-field edits merge; same-field conflict resolved by server arrival |
| ADR-9 | Cloudflare Worker limited to Google bridge | Reuse Syncore auth; avoid custom API | Only Google sign-in depends on Worker |
| ADR-10 | No analytics | Privacy (A16) | Success verified by manual scripts |

---

## 3. Data Model and API Specs

### 3.1 Data Model

Full schema, field constraints, rules matrix, indexes, and traceability are in **Doc 4**. Summary:

```
users/{uid}
invites/{code}
pets/{petId} 1─* preventive
             1─* visits (hospital | emergency | grooming)
             1─* labs
             1─* weights
             1─* members/{uid} (max 2)
```

- All record docs carry `createdBy`, `createdAt`, `updatedBy`, `updatedAt` (Schema: `createdByName` not needed; `updatedByName` for the "Edited by" line).
- Every pet has `memberUids: string[]` (1 or 2 entries), `ownerId`, `deletedAt`.
- Query for the signed-in user's dogs: `collection('pets').where('memberUids', 'array-contains', uid).where('deletedAt', '==', null)` (requires composite index IDX-1).
- Subcollections are loaded per pet with `onSnapshot`; merging and sorting happen in JS.

### 3.2 API Design

- **Style:** no REST API for records; Firebase SDK calls to Firestore + Auth. HTTP exists only for the Google bridge Worker.
- **Worker base URL:** `EXPO_PUBLIC_WORKER_URL` (default `https://colicare-auth.<subdomain>.workers.dev`).
- **Content type:** `application/json` for `/v1/*`; `text/html` for OAuth pages.
- **Envelope:** `{ "success": true, "data": {...}, "error": null }` or `{ "success": false, "data": null, "error": { "code": "...", "message": "..." } }`.
- **Browser bridge contract (copied from Syncore):** Google sign-in opens the system browser, not a WebView. App polls after 1.5 s, then backs off by doubling to one poll every 12 s, up to 120 s, and only while it is in the foreground. A full attempt uses at most 14 requests, so two fit in the Worker limit of 30 requests / 10 min / IP. The first poll after returning always runs, even past 120 s; the callback HTML page opens `colicare://` to return to the app. State is 64 hex chars from `crypto.getRandomValues`, stored in KV 10 min; completed result (ID token) stored 120 s, read once and deleted. `GOOGLE_AUTH_REDIRECT_URI` must match the Worker callback URL exactly.

### 3.3 Endpoint Specifications (Worker)

**API-1: Start Google sign-in**
- **Method and path:** `POST /v1/auth/google/start`
- **Auth required:** No. Rate limit: 30 requests / 10 min / IP.
- **Related:** FR-2, US-2
- **Success (200):** `{ "success": true, "data": { "url": "https://accounts.google.com/...", "state": "<64 hex>" }, "error": null }`
- **Errors:** `429 RATE_LIMITED`; `503 GOOGLE_AUTH_NOT_CONFIGURED` (app maps to "Google sign-in isn't set up yet" and opens email form); `500 GOOGLE_UNAVAILABLE`.

**API-2: Google OAuth callback**
- **Method and path:** `GET /oauth/google-auth/callback?code=...&state=...` (Google redirects here; not called by the app)
- **Related:** FR-2
- **Behaviour:** validates state in KV (single use, unexpired); if user denied or `error` param → stores status `error` / `reason: cancelled`; else exchanges code at Google token endpoint, verifies ID token audience/issuer/expiry, stores result `{status:'complete', idToken}` for `state` with 120 s TTL → HTML page with CSP that tries `colicare://`; invalid/expired state → HTML error page.
- **Errors:** never returns secrets or raw Google errors in HTML; generic message with Google account retry hint.

**API-3: Poll Google sign-in status**
- **Method and path:** `GET /v1/auth/google/status?state=<64 hex>`
- **Auth required:** No. Rate limit: 30 requests / 10 min / IP.
- **Success (200):** `{ "success": true, "data": { "status": "pending" | "complete" | "error", "idToken"?: "string", "reason"?: "cancelled" }, "error": null }`
- **Behaviour:** `complete` deletes KV entry before returning (single read). Unknown/expired state → `data.status = "error"`.
- **Errors:** `400 VALIDATION_ERROR` for malformed state; `429 RATE_LIMITED`.

**API-4: Health**
- **Method and path:** `GET /health`
- **Success (200):** `{ "success": true, "data": { "status": "ok", "version": "0.1.0" }, "error": null }`

### 3.4 Client Data Operations

| ID | Operation | Implementation | Rule dependency |
|---|---|---|---|
| OP-1 | Ensure profile | `getDoc(users/uid)`; if missing `setDoc` displayName + email | users rule |
| OP-2 | Watch my dogs | `onSnapshot(query(pets, array-contains uid, deletedAt == null))` | pets read rule + IDX-1 |
| OP-3 | Create dog | Online or offline `writeBatch`: create `pets/{id}` with `memberUids:[uid]`, `ownerId: uid`, create `members/{uid}` role `owner` | pet create + member create owner |
| OP-4 | Update dog | `updateDoc` changed fields only | pet update (member, membership unchanged) |
| OP-5 | Soft delete dog | `updateDoc(pet, { deletedAt: serverTimestamp(), updatedAt })`; cancel reminders; detach listeners | pet update owner soft delete |
| OP-6 | Record CRUD | `addDoc`/`collection(petId, sub)`; `updateDoc` changed fields; `deleteDoc` | record rules |
| OP-7 | Watch records | `onSnapshot(collection(petId, sub))` per pet, 4 subs (preventive, visits, labs, weights) + members | record read rules |
| OP-8 | Create invite | Generate 10-char code client-side; `setDoc(invites/code, {petId, petName, createdBy, status:'active', createdAt, expiresAt})`; collision → regenerate | invite create rule |
| OP-9 | Revoke invite | `deleteDoc(invites/code)` | invite delete rule (owner) |
| OP-10 | Redeem invite | Online `runTransaction`: read invite; check active/unexpired/pet `memberUids.size()==1`; update pet `memberUids` append uid; create `members/{uid}` role member with `inviteCode`; update invite `status:'used'` | join rules: pet self-add, member create, invite consume |
| OP-11 | Remove co-parent | `writeBatch`: delete `members/{coUid}`; update pet `memberUids` to `[ownerUid]` | member delete + pet remove rule (owner) |
| OP-12 | Update display name | `updateDoc(users/uid, {displayName})` then update own member docs' `displayName` for pets where member | users rule; member update is denied, so member name refresh is done by reading profile for owner/co-parent? See Doc 4 §8 note |
| OP-13 | Sign-out cleanup | `waitForPendingWrites(db)` (3 s timeout) → cancel reminders → `signOut(auth)` → `terminate(db)` + `clearPersistence` | client only |
| OP-14 | Permission-denied handler | On `permission-denied` from pet/records listener: sign out, cancel reminders, terminate + clear persistence | FR-25 |

Note on OP-12: member documents store `displayName` and `email` captured at join time and cannot be updated by non-owners under the rules. The record "Edited by" line uses `updatedByName` stored on each record by the writer. A co-parent who renames their profile keeps the old name on their member doc, so the owner sees the old name. Accepted v1 limitation (FAIL-9).

### 3.5 External Integration Contracts

| Integration | Endpoint / SDK | Auth | Failure handling |
|---|---|---|---|
| Firebase Auth | RNFirebase `auth()` | Public API key config | Map error codes; 20 s deadline on Firebase calls; retry profile ensure (300 ms, 700 ms) as Syncore |
| Firestore | RNFirebase `firestore()` | User ID token handled by SDK | Native cache + queue; rules denials invoke OP-14 |
| Google token endpoint | `https://oauth2.googleapis.com/token` (Worker only) | Client id + secret in Worker secrets | Worker returns generic error; app shows retry/cancel |
| Google userinfo | ID token claims (verified in Worker) | — | Reject bad audience/issuer/expiry |
| Google sign-in native module | Android only, when Web client id set | SHA-1 registered | Map DEVELOPER_ERROR → "not set up yet" |

### 3.6 File and Media Handling

- **Accepted:** one photo per dog from the image library, square crop (picker `allowsEditing`, aspect 1:1).
- **Processing:** `expo-image-manipulator` resize to 512×512, JPEG, compress 0.6, base64. Build data URL `data:image/jpeg;base64,...`.
- **Caps:** if string > 600,000 chars, retry at 384 px / compress 0.5; if still > 600,000 chars, reject: "Photo is too large. Try a different one." Pet doc stays far below Firestore's 1 MiB limit (other fields capped to ~5 KB total).
- **Storage location:** `pets/{petId}.photoDataUrl`. No file storage service.
- **Access control:** same rules as the pet document (members only, hidden when soft deleted).
- **Cleanup:** bytes have no separate lifecycle; replaced on new photo; removed on soft delete is not needed because hidden.

---

## 4. Security and Testing

### 4.1 Authentication and Authorization

| ID | Requirement | Implementation |
|---|---|---|
| SEC-1 | Password storage | Firebase Auth handles hashing; app never stores passwords |
| SEC-2 | Session handling | RNFirebase native session persistence; refresh automatic; sign out clears session + Firestore cache |
| SEC-3 | Authorization | Firestore rules: members read/write records; owner manages invite, removal, delete; users own profile only |
| SEC-4 | Invite protection | 10 chars from 31-char alphabet via `expo-crypto`; `get` only by exact code for signed-in users; `list` denied; 24 h expiry; single use; owner revoke; 1 active code per pet (new create replaces by revoke first) |
| SEC-5 | Abuse and rate limits | Worker: 30 req/10 min/IP on auth start/status; Firebase Auth built-in limits; Firestore rules deny all unlisted paths |
| SEC-6 | Removal | Owner removal updates pet + member atomically; rules immediately deny removed uid; client OP-14 signs out and clears cache on permission-denied |
| SEC-7 | Secrets | Worker secrets only in Cloudflare; public Firebase config OK in bundle; `google-services.json` / plist gitignored |
| SEC-8 | Worker pages | CSP, escape dynamic values, no token in URL (token stays in KV until polled), state single-use |

**Permission matrix:**

| Resource / action | Signed out | Furparent (member) | Owner (creator) |
|---|---|---|---|
| Read own `users/{uid}` / write own profile | No | Yes (own) | Yes (own) |
| Read pet, members, records of a dog | No | Yes (active pet) | Yes |
| Create pet + own owner member doc | No | Yes (self as owner) | Yes |
| Edit pet basics / records | No | Yes | Yes |
| Soft delete pet | No | No | Yes |
| Read/create/revoke invite for pet | No | No | Yes (create only if 1 member) |
| Get invite by exact code | No | Yes | Yes |
| Join pet by valid code | No | Own uid only, when 1 member | n/a (already member) |
| Remove co-parent | No | No | Yes |
| List invites | No | No | No |
| Read records of soft-deleted pet | No | No | No |

### 4.2 Application Security Controls

| ID | Threat | Mitigation |
|---|---|---|
| SEC-9 | Over-broad rules | Default-deny structure; every collection explicitly matched; rules unit tests in emulator |
| SEC-10 | Third furparent joins | Pet update rule allows 1→2 only; member create requires pet post-state `memberUids.size() == 2`; invite create requires 1 member |
| SEC-11 | Code brute force / enumeration | 31^10 ≈ 8×10^14 space, 24 h expiry, no list; Worker rate-limits auth; native Firestore SDK has no custom throttling (residual, FAIL-7) |
| SEC-12 | Expired/reused invite | `expiresAt > request.time`, status `active`→`used` only, pet 1→2 check |
| SEC-13 | Removed member keeps reading offline | Rules deny server reads; client clears cache on permission-denied; residual cached data until next sync noted (FAIL-6) |
| SEC-14 | Sign-out on shared device | Flush pending writes, terminate + `clearPersistence` before/after sign-out |
| SEC-15 | Sensitive logs | No logging of notes, emails, id tokens in production |
| SEC-16 | Dependency vulnerabilities | `npm audit` review before release; dev-only tooling findings tracked (Syncore known Expo CLI audit findings) |
| SEC-17 | Worker OAuth CSRF / token leak | Random single-use state, strict redirect URI, CSP, ID token only via KV poll |

### 4.3 Secrets and Configuration

- `.env.example` lists: `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (optional), `EXPO_PUBLIC_WORKER_URL`.
- Worker `.dev.vars.example`: `GOOGLE_AUTH_CLIENT_ID`, `GOOGLE_AUTH_CLIENT_SECRET`, `GOOGLE_AUTH_REDIRECT_URI`; `wrangler.toml` holds KV binding `COLIKARE_KV` and plain vars.
- Native config files `google-services.json` (Android) and `GoogleService-Info.plist` (iOS) are gitignored; documented in README.
- `src/lib/config.ts` throws at startup naming the first missing `EXPO_PUBLIC_*` variable.

### 4.4 Privacy and Compliance

- Data collected: furparent display name and email; dog profile and health records; invite codes and member names.
- Not medical-grade; no HIPAA/clinical claims. Personal consumer app.
- No third-party analytics. Google receives OAuth data only when the user chooses Google sign-in. Firebase/Cloudflare process data as providers.
- Deletion: soft delete hides dog from all reads; account deletion and purge out of v1 (A17). Export out of v1.
- Device: OS app sandbox; sign-out clears Firestore persistence; removed co-parent is cleared on next sync (SEC-13).

### 4.5 Testing Strategy

| Level | Covers | Tool | Target |
|---|---|---|---|
| Unit | dates (`addMonths`, age, due status), weights conversion, invite code format/generation, validators, due/Coming up selectors, coat contrast | Jest | Every pure function; 90% on `lib` + feature logic |
| Screen | Sign in/register/reset, Home deck/empty, records sections, forms validation, invite sheet, join errors | Jest + Testing Library RN | All P0 screens render and validate |
| Rules | Member access, outsider denial, owner-only, join transaction, 2-member cap, invite expiry/revoke/reuse, soft delete, record CRUD | Firebase emulator + rules-unit-testing | Every rule branch |
| Integration | Auth flows with mocked RNFirebase; Worker bridge with mocked fetch; Worker tests | Jest | Auth + bridge |
| Manual / device | Offline cold launch, offline write survive restart, 2-account share, removal, reminders, sign-out guard, 360×640 layout, text scale | GL-2 script | All pass before personal use |
| Security | Rules review + secrets scan (`git grep` for keys) | Manual | Zero findings |

### 4.6 Test Cases

**TEST-1: Email login validation** — Covers US-1, FR-1. Invalid email → inline error; password < 8 → inline error; valid → `signInEmail` called once; wrong password error mapped. Type: Unit/Screen.

**TEST-2: addMonths end of month** — Covers US-9, FR-9. `addMonths('2026-01-31', 1) = '2026-02-28'`; `addMonths('2024-02-29', 12) = '2025-02-28'`; `addMonths('2026-07-12', 3) = '2026-10-12'`. Type: Unit.

**TEST-3: Coming up selection** — Covers US-8, FR-8. Two dogs, one overdue vaccine and one future grooming, none due, duplicate types → only next due per pet/type (each vaccine by name) + next groom, overdue first, dog names joined. Type: Unit.

**TEST-4: Mark done creates record** — Covers US-10, FR-10. Existing vaccine record + Mark done today interval 12 → new record with `doneDate = today`, `nextDue = addMonths(today,12)`, old doc unchanged. Type: Unit/Screen.

**TEST-5: Emergency validation** — Covers US-12, FR-11/12. Missing "What happened" → error; medicine row without name → inline error; 11th medicine blocked; valid record with 2 medicines and responses saves with kind `emergency`. Type: Unit/Screen.

**TEST-6: Weight formatting** — Covers US-15, FR-14. 12.4 kg → "12.4 kg"; in lb → "27.3 lb"; invalid 0, negative, text rejected; same-date entry updates existing after confirm. Type: Unit.

**TEST-7: Invite code format** — Covers US-17, FR-18. Generated codes are 10 chars, only alphabet, never contain I/L/O/0/1; generator is unbiased (chi-square smoke test over 10k codes); regex rejects lowercase/punctuation. Type: Unit.

**TEST-8: Rules — members and outsiders** — Covers US-16, FR-20. Owner and co-parent read/write records; signed-in outsider read/write denied; non-member invite list denied; `users/{other}` denied. Type: Rules.

**TEST-9: Rules — join, cap, expiry** — Covers US-18, FR-19/20. Valid join transaction succeeds (pet has 2 uids, member doc, invite `used`); 3rd furparent transaction fails; expired code fails; used code fails; revoked code fails; joining own code fails. Type: Rules.

**TEST-10: Rules — owner-only admin** — Covers US-6, US-19, FR-6/20. Co-parent cannot delete dog, create invite, remove member, or change `memberUids`/`ownerId`; owner removal succeeds; soft-deleted pet and its records unreadable to both. Type: Rules.

**TEST-11: Sign-out guard** — Covers US-4, FR-4. Pending writes unresolved after 3 s → confirm dialog; cancel keeps session; confirm calls cleanup; no pending → signs out directly. Type: Integration.

**TEST-12: Photo cap** — Covers US-5, FR-24. 512 px result under cap saved; 384 px retry when over; over cap after retry rejected with copy. Type: Unit.

**TEST-13: Reminder rebuild** — Covers US-22, FR-21. Given 3 due dates (one past, two future) → 2 scheduled notifications at 09:00 with deterministic ids; toggled off → all cancelled; sign-out → all cancelled. Type: Unit (mocked notifications).

**TEST-14: Worker bridge** — Covers US-2, FR-2. Start returns valid URL/state; 503 maps to not-set-up; polling pending → complete; cancel; timeout; malformed URL rejected. Type: Unit (copied Syncore tests).

### 4.7 Test Data and Environments

- **Rules tests:** Firebase emulator on project id `demo-colicare-rules`; port 8085; seed helpers create owner, co-parent, pet, invite, records with fixed IDs (`pet-papu`, `pet-puma`). No production data.
- **Dev seed (emulator only):** 2 accounts + 4 dogs (Papu, Puma, Luca, Colleen) with sample records matching the mock copy; script refuses to run unless emulator host env is set.
- **Screen tests:** mock `src/lib/firebase` module and `features/auth/AuthProvider`; deterministic clock via Jest fake timers.
- **Manual devices:** two Android phones (or one phone + emulator) with two test accounts.

### 4.8 Quality Gates

- [ ] `npm run lint` passes.
- [ ] `npm run typecheck` passes.
- [ ] `npm test` passes.
- [ ] `npm run test:rules` (emulator) passes.
- [ ] Worker `npm test` + typecheck pass.
- [ ] No P0 acceptance criteria open; offline + share scripts pass on device.
- [ ] No secrets or config files committed.

---

## 5. Deployment and DevOps

### 5.1 Environments

| Environment | Purpose | URL / target | Data |
|---|---|---|---|
| Local (emulators) | Development and rules tests | Firebase emulators via env switch in dev only | Seed / fake |
| Local device build | Personal use and manual tests | Dev build on phone, real Firebase project | Real |
| Staging | None in v1 (single project, personal app) | — | — |
| Production | Personal use | Same Firebase project + deployed Worker | Real |

### 5.2 Local Setup

```bash
git clone <repo> C:\Projects\coli
cd C:\Projects\coli
npm install
Copy-Item .env.example .env
# fill EXPO_PUBLIC_* variables from Firebase console and Worker URL
cd worker
npm install
Copy-Item .dev.vars.example .dev.vars
# fill Google OAuth secrets when enabling Google sign-in
cd ..
# Firebase native config files (gitignored):
# android/app/google-services.json and ios GoogleService-Info.plist
npx expo prebuild
npx expo run:android      # dev build on Android device/emulator; Expo Go is NOT supported
```

- **Prerequisites:** Node 22 LTS+, npm, Git, JDK 21+, Android Studio/SDK for Android; macOS/Xcode or EAS for iOS; Firebase CLI; Wrangler (`npx wrangler login`); Expo Go not used.
- **Rules tests:** `npm run test:rules` (emulator on 8085; JDK 21+).
- **Common problems:** config error names the missing variable; Android build fails without `google-services.json`; firebase package + RNFirebase both installed is fine, but app code imports RNFirebase only (`src/lib/firebase.ts`); `app code imports 'firebase'` lint rule blocks accidental JS SDK use in `src/`.

### 5.3 Build and Release

- **Build command (Android):** `npx expo run:android --variant release` for local release test; dev: `npx expo run:android`.
- **iOS:** EAS dev build (`eas build --profile development --platform ios`) needs Apple account for device provisioning; no store release in v1.
- **Versioning:** `0.1.x` in `app.config.ts`; bump minor per milestone.
- **Release checklist:** gates in 4.8; deploy rules/indexes and Worker; rebuild dev app; run GL-2 manual script on two accounts.

### 5.4 CI/CD Pipeline

No hosted CI in v1 (personal app, no store). Local gate commands must pass before each milestone commit. If CI is added later, run the same commands plus emulator rules tests.

### 5.5 Infrastructure

- **Hosting:** Firebase project `colicare` (Spark), Cloudflare Worker `colicare-auth` (Free), KV namespace `COLIKARE_KV`.
- **Firestore:** production mode, region chosen at project creation (e.g. `asia-southeast1`, near users); automatic multi-region not needed.
- **Domain/DNS/SSL:** none; default `*.workers.dev` HTTPS.
- **Cost:** $0. Watch Spark daily quotas: 50k reads, 20k writes, 20k deletes, 1 GiB stored, 10 GiB/month egress. Rules `get()`/`getAfter()` calls are billed as reads.
- **Read-cost note:** Home listens to 1 pets query + 4 subcollections + members per pet. Ten pets ≈ 50 listeners, each doc change one read. Well inside personal use.

### 5.6 Database Operations

- Deploy rules/indexes: `firebase deploy --only firestore:rules,firestore:indexes` (or `npx firebase-tools`).
- Rules are versioned in `firebase/firestore.rules`; change process: edit → run emulator tests → deploy.
- No managed Firestore backups/exports on Spark (limitation, FAIL-8). No destructive migrations planned in v1; schema changes are additive client-side.
- Emulator seed resets with emulator restart.

### 5.7 Monitoring and Logging

| ID | What | How | Alert |
|---|---|---|---|
| DEP-1 | Worker health | `GET /health` + Cloudflare Workers metrics | Manual check after deploy |
| DEP-2 | Firebase quota/billing | Firebase console usage page (Spark, no billing anyway) | Near 80% quota → reduce listeners or accept pause |
| DEP-3 | Client errors | `console.warn` in dev; no crash reporting in v1 | Personal observation; Crashlytics later (dev build can add) |
| DEP-4 | Worker errors | `wrangler tail` during setup/testing | Manual |

### 5.8 Backup, Recovery, Rollback

- **Backup:** no managed Firestore backups on Spark; each phone keeps a native offline cache copy as accidental partial protection. Manual JSON export is out of v1 (A17). Risk accepted for personal data; if data grows valuable, add export in a later feature.
- **RTO/RPO:** no formal target; re-install requires online sign-in and server copy.
- **Rollback:** Worker `wrangler deployments list` then `wrangler rollback <id>`; rules rollback by redeploying previous `firestore.rules` from git; app rollback by rebuilding previous commit.

### 5.9 Operational Runbook

- **App cannot connect locally:** check phone and PC network; Worker URL reachable; Firebase config in `.env`; restart Metro with `npx expo start -c`; rebuild dev app after native config changes.
- **Google sign-in fails:** confirm Worker secrets (`npx wrangler secret list`), redirect URI matches exactly, Android package + SHA-1 registered for native picker. Email login must still work.
- **Rules tests fail to start:** JDK 21+, port 8085 free.
- **Firestore writes denied unexpectedly:** read rule evaluation path in emulator logs; check pet `memberUids` and `deletedAt`.
- **Quota exceeded:** wait for daily reset; remove unused listeners; no billing upgrade by policy.
- **Leaked Worker secret:** rotate in Google Cloud + `wrangler secret put`, redeploy Worker.
- **User stuck removed:** removed member signs out and back in; re-invite only if seat free.

---

## 6. Implementation Plan (milestones)

Details, tasks, and gates are in **Doc 5**.

| Milestone | Deliverable | Covers | Done when |
|---|---|---|---|
| M1 Foundation | Expo dev app, theme, config, tests | A1, A2, A18 | App runs on Android dev build, lint/typecheck/test pass |
| M2 Backend | Firebase project, rules/indexes, Worker, rules tests | FR-18..20, NFR-2 | Emulator rules suite passes; Worker health green |
| M3 Auth | Sign-in/register/reset, session, sign-out guard | FR-1..4 | Auth tests pass; real email login works |
| M4 Data | Paths, validators, due logic, CRUD, invites | FR-5..20 | Unit tests + rules tests pass |
| M5 Shell + Home | Nav, tokens, cards, Coming up, tiles | FR-7, 8, 16 | Home screen tests pass, device check |
| M6 Records | Records page + all forms | FR-9..15 | Record flow tests pass on device |
| M7 Sharing | Invite, join, remove, permission-denied | FR-18..20, 25 | 2-account flow passes on devices |
| M8 Finish | Records tab, Settings, reminders, polish | FR-17, 21..23 | Full gates + GL-2 offline script pass |

### 6.2 Technical Risks

| Risk | Likelihood | Impact | Mitigation | Ref |
|---|---|---|---|---|
| RNFirebase build breaks on new Expo/RN version | Medium | Blocks builds | Pin versions from Syncore/Expo SDK 58; verify on Phase 1 before feature work | A1, A2 |
| Rules getAfter complexity in join transaction | Medium | Sharing broken or bypassable | Emulator rules tests TEST-9/10 first; simplify to online-only join | ADR-3 |
| Listener count grows with dogs | Low | Read quota | 10-dog soft limit; one set of listeners mounted per screen | ADR-6 |
| Removed member offline cache | Medium | Privacy | OP-14 cache clear; residual until sync documented | SEC-13 |
| Photo doc size / Firestore doc limit | Low | Save error | Resize + cap + retry | A11 |
| Offline write rejected on sync (rules changed/removal) | Low | User sees error late | Permission-denied handler; record rejected shown? v1 signs out; acceptable |
| No backups on Spark | Medium | Data loss if project deleted | Documented limitation; export feature later | A17, FAIL-8 |

### 6.3 Definition of Done (Technical)

- [ ] Feature merged with tests (unit/screen/rules as applicable).
- [ ] Lint, typecheck, tests, rules tests pass.
- [ ] Offline behaviour considered and manually tested for changed flows.
- [ ] New strings in `copy.ts` (no hard-coded UI text).
- [ ] BLUEPRINT.md updated first if behaviour differs.
- [ ] Device smoke done for UI features.

---

# DOC 3: APP FLOW AND UI/UX DESIGN BRIEF

# PART A: APP FLOW

## 1. Flow Overview

### 1.1 Summary

First open: sign in (or create account) → Home. With no dogs, Home invites Add dog or Join with code. Main loop: Home card deck and Coming up → tap card → Medical records → add/edit records; share a dog with one co-parent through a code. Every screen works from cache offline.

### 1.2 User Types and Entry Points

| User type | Arrive via | First screen | Goal |
|---|---|---|---|
| New furparent | App icon, dev build | Sign in | Create account, add first dog |
| Returning furparent | App icon | Boot → Home (cached if offline) | See due dates, open records |
| Invited co-parent | App icon, has code | Sign in → Join with code | Add shared dog to own deck |
| Owner | App icon | Home | Send code, remove co-parent, delete dog |

### 1.3 Assumptions

See G.2.

---

## 2. Screen Inventory

| ID | Screen | Purpose | Access | Related |
|---|---|---|---|---|
| SCR-01 | Sign in | Auth entry; matches `pet care.html` | Signed out | US-1, US-2 |
| SCR-02 | Create account | Register with email | Signed out | US-1 |
| SCR-03 | Forgot password | Send reset email | Signed out | US-3 |
| SCR-04 | Boot | Splash, session restore, profile ensure, config error | Any | US-4 |
| SCR-05 | Home | Greeting, dog deck, Coming up, tiles, weight | Member | US-7, US-8, US-21 |
| SCR-06 | Dogs | All dogs list/grid, Add dog, Join with code | Member | US-5, US-18 |
| SCR-07 | Add sheet | Center + actions | Member | US-9..15 |
| SCR-08 | Medical records | Dog basics, sections, history, shared with, edit/delete/share | Member | US-16 |
| SCR-09 | Pet basics form | Add/edit dog basics + photo + coat | Member | US-5 |
| SCR-10 | Preventive form | Add/edit preventive, Mark done | Member | US-9, US-10 |
| SCR-11 | Visit form | Hospital, emergency, grooming records + medicines | Member | US-11..13 |
| SCR-12 | Lab form | Add/edit lab result | Member | US-14 |
| SCR-13 | Weight form | Add/edit weight entry | Member | US-15 |
| SCR-14 | Records timeline | All records across dogs, filter chips | Member | US-20 |
| SCR-15 | Settings | Account name, units, reminders, sign out | Member | US-4, US-22, US-23 |
| SCR-16 | Share & co-parent sheet | Invite code, send, revoke, co-parent info, remove, delete dog | Owner (info for all) | US-6, US-17, US-19 |
| SCR-17 | Join with code | Enter code and join | Member | US-18 |
| SCR-18 | Global states | Offline banner, empty, error, permission denied, toasts | Any | FR-23, 25 |

---

## 3. Site Map and Navigation

### 3.1 Site Map

```
Signed out
├── Sign in (SCR-01)
├── Create account (SCR-02)
└── Forgot password (SCR-03)

Signed in
├── Home (SCR-05)
│   └── Medical records (SCR-08)
│       ├── Share & co-parent sheet (SCR-16)
│       └── Forms (SCR-10, SCR-11, SCR-12, SCR-13)
├── Dogs (SCR-06)
│   ├── Add dog (SCR-09)
│   ├── Join with code (SCR-17)
│   └── Medical records (SCR-08)
├── Add sheet (SCR-07) → forms, Add dog, Join with code
├── Records (SCR-14) → Medical records
└── Settings (SCR-15)
```

### 3.2 Navigation Map

| Item | Label | Icon (outline) | Goes to | Visible to |
|---|---|---|---|---|
| Nav 1 | Home | house | SCR-05 | Member |
| Nav 2 | Dogs | paw | SCR-06 | Member |
| Nav 3 | + | plus in dark circle | Opens SCR-07 | Member |
| Nav 4 | Records | folder / list | SCR-14 | Member |
| Nav 5 | Settings | gear | SCR-15 | Member |

- **Primary navigation:** floating pill bottom bar (image reference: rounded bar, active item is a dark pill with white icon and text; inactive items muted icons; center + dark circle).
- **Hidden on:** auth screens, Medical records (stacked screen with Back), full-height bottom sheets.
- **Deep links:** `/pets/[petId]/records` can be opened from Home tiles/records; if signed out, redirect to Sign in and return after sign-in (route intent in memory, v1 may ignore and land Home — acceptable, but attempt restore).
- **Back:** Android hardware back closes sheets first, then navigates back; from records returns to previous tab.

---

## 4. User Flows

### FLOW-1: Sign in / register (detailed)

- **Related:** US-1, US-2, US-3, US-4; SCR-01..04
- **Trigger:** Signed-out launch.

| Step | User action | System response | Next screen |
|---|---|---|---|
| 1 | Opens app | Config check; auth state restored (native); if no user → Sign in | SCR-01 |
| 2 | Taps Continue with Google | Android native picker (if configured) or browser bridge; busy state with Cancel | SCR-04 spinner overlay |
| 3 | Completes Google | `signInWithCredential`; ensure profile (retry 300/700 ms); Home | SCR-05 |
| 3a | Google not configured | Message "Google sign-in isn't set up yet"; opens email form | SCR-01 |
| 3b | Cancels | Returns to idle; no error banner | SCR-01 |
| 4 | Uses email instead | Expands email + password fields; email focused | SCR-01 |
| 5 | Logs in | Validate; busy; sign in; profile; Home | SCR-05 |
| 5a | Wrong password | Banner mapped message; password kept? cleared; email kept | SCR-01 |
| 6 | Creates account | Register form; valid → account + display name; Home | SCR-05 |
| 7 | Forgot password | Email form → neutral success panel | SCR-03 |

- **Failure paths:** offline → banner "You're offline. Connect to sign in."; timeout → retry message; invalid input → inline errors, focus first invalid field.

### FLOW-2: Home (detailed)

- **Related:** US-7, US-8, US-21; SCR-05
- **Trigger:** Signed in, Home tab focused.

| Step | User action | System response | Next screen |
|---|---|---|---|
| 1 | Opens Home | Greeting; cached deck and lists render immediately; offline banner if no connection | SCR-05 |
| 2 | Swipes left/right on deck | Next/previous dog card comes forward; page dots update | SCR-05 |
| 3 | Taps front card | Opens that dog's records | SCR-08 |
| 4 | Taps a Coming up row | Opens that dog's records at Preventive section; overdue rows show Mark done action | SCR-08 |
| 5 | Taps Hospital visits tile | Records tab with Hospital filter | SCR-14 |
| 6 | Taps Emergency / Lab / Grooming tile | Records tab with matching filter | SCR-14 |
| 7 | Taps Weight trend | Records tab with Weight filter (or scrolls to weight section) | SCR-14 |

- **Empty (no dogs):** illustration area + "No dogs yet" + Add dog + Join with code.
- **Empty (dogs, no due items):** "Nothing due. Enjoy the cuddles."

### FLOW-3: Add dog (detailed)

- **Related:** US-5; SCR-06/05 → SCR-09.

| Step | User action | System response | Next screen |
|---|---|---|---|
| 1 | Taps Add dog | Form opens (bottom sheet or full screen) with coat preselect | SCR-09 |
| 2 | Picks photo | Library picker → square crop → resized preview | SCR-09 |
| 3 | Fills fields | Inline validation on blur | SCR-09 |
| 4 | Saves | Creates pet + owner member atomically; closes; new card on Home | SCR-05 |

- **Failure:** photo over cap after retry → inline error; missing name → inline error; offline → saved locally and queued (allowed; batch with serverTimestamp works offline).

### FLOW-4: Preventive record and Mark done

- **Related:** US-9, US-10; SCR-10.
- Steps: records page Preventive → Mark done (or Add) → form with type segmented, name (vaccine), done date, interval, next due, note → Save → new record inserted; last/next recomputed; Coming up updates; reminders rebuilt.
- **Failure:** done date in future → inline error; interval outside 1–60 → error; next due before done date → error.

### FLOW-5: Emergency / hospital / grooming visit

- **Related:** US-11..13; SCR-11.
- Steps: Add → Emergency (or Hospital, Grooming) → date (+time for emergency) → kind fields → medicines list (Add medicine opens inline row editor) → Save → entry shows at top of section with badge (red cross for emergency) → appears in Records timeline and Home tile.
- **Failure:** missing required field → inline; >10 medicines → Add disabled with note; offline → queued.

### FLOW-6: Invite and join (detailed)

- **Related:** US-17, US-18; SCR-16, SCR-17.

| Step | Owner | Co-parent |
|---|---|---|
| 1 | Records → Shared with → Send invite code | — |
| 2 | Sheet creates code (online; error if offline) and shows "ABCD2345KJ · expires in 24 h" | — |
| 3 | Send invite opens share sheet with message | — |
| 4 | — | Signed in → Join with code → enters code → Join (online) |
| 5 | — | Transaction validates code (active, not expired, pet has 1 member) → joins → Home shows dog card + toast "You joined Papu" |
| 6 | Share sheet now shows "Shared with 1 of 2 furparents"; Send invite disabled | Records editable for both |

- **Failures:** code invalid/expired/used/revoked/own dog/already joined/3rd furparent/offline with exact copy in Doc 3 Part B §11.

### FLOW-7: Remove co-parent / delete dog

- Owner Share sheet → Remove (confirm) or Delete dog (confirm) → batch/soft delete → on co-parent's next sync, permission denied → sign out + clear cache.
- **Cancel:** nothing changes.

### FLOW-8: Offline edit and sync

- Trigger: network lost while app open or device offline.
- Steps: banner shows; writes queue natively; UI uses optimistic snapshot; reconnect → queued writes pushed (server rules may reject → OP-14 or error toast); banner hides; reminders rebuilt on reconnect/foreground.

---

## 5. State and Edge Case Flows

| Situation | Behavior | Screen / message |
|---|---|---|
| First visit, no data | Empty home with two actions | SCR-05: "No dogs yet" / "Add your first dog" |
| Offline with cache | Show data + sticky slim banner | All app screens: "Offline. Changes save here and sync when you're back." |
| Offline, first login | Sign-in blocked with copy | SCR-01: "You're offline. Connect to sign in." |
| Offline, join | Join blocked | SCR-17: "Joining needs internet. Try again when you're online." |
| Offline, create invite | Blocked | SCR-16: "Sending an invite needs internet." |
| Session expired offline | Continue with cached identity; refresh silently when online | No dialog |
| Token invalid / signed out server-side | Auth state change → Sign in | SCR-01 |
| Removed co-parent sync | Permission denied → sign out, cancel reminders, clear cache | SCR-01 with banner "You no longer have access to these records." (message set once) |
| Server error / rules failure on save | Keep form open with banner, no data loss | Form banner: "Couldn't save. Check your connection and try again." |
| Soft-deleted dog open | Show unavailable state | "This dog is no longer available." + Go home |
| Slow subscribe | Skeleton card blocks + skeleton rows | Home/Records |
| Duplicate submit | Save disabled while pending | All forms |
| Destructive action | Confirm naming dog/member/record; states what is lost | Delete dog, remove co-parent, delete record, sign out with pending |
| Sign out while syncing | Wait 3 s, then confirm dialog | SCR-15 |
| Notification permission denied | Reminders off, note under toggle | SCR-15: "Allow notifications in phone settings to get due-date reminders." |
| Text scale 200% | Values wrap; card grows; no clipped critical info | All screens |
| Double-tap card | Opens once; deck animation locked while navigating | Home |

---

## 6. Screen-by-Screen Specifications

### SCR-01: Sign in
- **Purpose:** authenticate with Google or email. **Entry:** signed-out launch. **Exit:** Home, register, reset.
- **Layout (mobile, portraity):** cream gradient background; stacked dog art holding record card (top, ~72% width); cream panel overlapping dog's bottom edge; inside: mini health chart (Pet health record + cross + ECG + 3 rows); title "When's my next shot?"; subtitle "Log in to see upcoming vaccines and every pet's health history."; Google pill; "Use email instead" link; email form (when open); footer "New here? Create an account"; message line.
- **Elements:**

| ID | Element | Type | Behavior |
|---|---|---|---|
| E1 | Dog art | Pressable SVG | Pet → heart burst + speech lines ("Hehe, that tickles!", "I missed you!", "One more pat?"); focus rotates character; reduced motion disables |
| E2 | Health record chart | Static | Rows: Vaccines & deworming, Vet visits & lab results, Weight trend. Last row turns done with "Ready" while signing in |
| E3 | Continue with Google | Pill (white, edge outline + shadow) | Starts Google flow; spinner + "Signing in."; Cancel link while pending |
| E4 | Use email instead | Text link | Toggles email form, updates to "Hide email" |
| E5 | Email + Password fields | Round inputs | Email keyboard, password with Show/Hide; validation on blur |
| E6 | Log in | Pill (charcoal) | Validates then signs in; disabled while busy |
| E7 | Forgot password? | Link | Push reset screen |
| E8 | New here? Create an account | Link | Push register |
| E9 | Message area | Text | Errors/busy/status; live region |

- **States:** idle; email open; Google pending; email pending; errors; offline; waits up to 3 s for Nunito, then falls back to the system font (never blocks login).
- **Validation:** email regex (`^[^\s@]+@[^\s@]+\.[^\s@]+$`, ≤254); password 8–128. Errors: "Enter a valid email." / "Password must be 8 to 128 characters."
- **Related:** US-1, US-2, FLOW-1.

### SCR-02: Create account
- **Purpose:** register email. **Entry:** Sign in → Create an account. **Exit:** Home or Back.
- **Layout:** same cream background; back arrow; title "Create your account"; subtitle; fields Name, Email, Password (helper "8 to 128 characters"), Confirm password; primary "Create account"; footer "Already have an account? Log in". AuthScaffold style adapted to paper palette + Nunito.
- **Validation:** name 1–80; email; password 8–128; confirm matches. Banner for duplicate email / offline.
- **States:** idle, pending, field errors, banner.

### SCR-03: Forgot password
- **Purpose:** send reset email. **Entry:** Sign in link. **Exit:** Back.
- **Elements:** back; title "Reset your password"; body; email field; primary "Send reset link"; success panel "If an account exists for that email, a reset link is on the way." + "Back to sign in". Offline/rate-limited → banner; other errors → neutral success.

### SCR-04: Boot
- **Purpose:** restore session, check config, ensure profile. **Shows:** dog mark + cream background splash; error state if config missing (dev) or profile load failed: "Couldn't load your profile" + Retry + Sign out.

### SCR-05: Home
- **Purpose:** overview and navigation hub. **Entry:** tab, after login.
- **Layout top→bottom:** safe area; header "Good morning, Chris" (time-based: morning <12, afternoon <18, evening otherwise; first name from profile; **no avatar**); dog card deck (top card ~200 px tall, next two peek below, horizontal swipe; page indicator under deck); "Coming up" header + "See all"; one checklist card per due item (no calendar or day strip); tiles grid 2×2 (Hospital visits, Emergency, Lab results, Grooming); "Weight trend" card with one row per dog (name left, latest weight right); bottom padding for pill tab bar.
- **Elements:**

| ID | Element | Behavior |
|---|---|---|
| E1 | Greeting | Read-only; no avatar, no notifications icon |
| E2 | Dog card deck | Swipe left/right; tap front card → SCR-08; peek tap brings forward |
| E3 | Coming up card | Accent bar on the left in the status color, title `Luca & Puma - Rabies`, due date below (with "Overdue" or "Today" in front), checkbox on the right; tap card → SCR-08 records; tap checkbox → SCR-10 mark done, or SCR-11 new groom; a card with several dogs asks "Which dog?" first |
| E4 | See all | SCR-14 filtered All |
| E5 | Tiles | Show latest across dogs: dog name + date + short text; empty "None yet"; tap → SCR-14 filter |
| E6 | Weight trend | Name + latest weight per dog; tap → Records Weight filter |
| E7 | Empty state | No dogs: "No dogs yet" + Add dog + Join with code |

- **States:** loading skeleton; empty no dogs; empty records; offline banner; data normal; soft-deleted dogs excluded.
- **Data:** user profile (name), pets query, preventive, visits, labs, weights per pet.
- **Related:** US-7, US-8, US-21.

### SCR-06: Dogs
- **Purpose:** all dogs and add/join. **Entry:** tab.
- **Elements:** title "Dogs"; "+" button top-right + primary actions "Add dog" and "Join with code"; cards/list rows with photo/name/breed/age and "Shared with 1 of 2" indicator; FAB-like action bar; empty state same as Home.
- **States:** list, empty, offline, loading skeleton.

### SCR-07: Add sheet
- **Purpose:** single place to start any new entry. **Entry:** center + in tab bar.
- **Layout:** bottom sheet, rounded top 32, drag handle, title "Add", grid/list of actions: Add dog, Join with code, Preventive care, Hospital visit, Emergency, Grooming, Lab result, Weight.
- **Behavior:** if more than one dog and action needs a dog → second step "Which dog?" list with photo + name; if one dog → preselected. Closes on overlay/X/Back.
- **States:** disabled actions while offline for Add dog? Add dog offline allowed; Join needs online (disabled with hint).

### SCR-08: Medical records
- **Purpose:** per-dog health record. **Entry:** card tap, Coming up row, Dogs list, Records row, tile.
- **Layout:** top bar Back + overflow menu (Edit basics, Share, Delete dog [owner]); header card: photo, name, breed line (breed · sex · age or "Age unknown"), latest weight; "Shared with: just you" or "You and <name> · 1 of 2 furparents"; sections in order:
  1. Basics (sex, birth date, age, color, microchip, sterilized, allergies, conditions, vet, insurance, notes; show "Add details" for empty optional).
  2. Preventive care: three rows Vaccine / Deworming / Tick & flea, each last done, next due with status pill, history count, "Mark done" + "Add"; expandable history list (edit/delete per record).
  3. Grooming: "Last groom: <date> · <groomer>" + next groom if set + history + Add.
  4. Emergency: red-cross section header; emergency history entries (date, doctor/hospital, what happened, meds with response) + Add emergency.
  5. Hospital visits: history + Add.
  6. Lab results: history + Add.
  7. Weight: line chart (SVG) of last 12 entries, latest + change, history rows + Add.
- **States:** loading skeleton; sections empty with one-line copy; offline; unavailable (deleted/forbidden): "This dog is no longer available." + Go home; record save error toast.
- **Actions:** edit/delete per record (co-parent allowed; confirm dialog names record type and date); owner-only menu items hidden for co-parent.
- **Related:** US-16, FLOW-4..6.

### SCR-09: Pet basics form
- **Purpose:** add/edit dog. **Entry:** Add dog, Dogs, records overflow, empty Home.
- **Fields:** photo picker (tap circle: Choose photo / Take photo optional — library only in v1; Remove photo); Name*; Breed ("+ Add another breed" for mixed breeds); Sex segmented Male / Female / Unknown; Birth date (date picker, clearable, not future); Color/coat description; Microchip; Sterilized toggle; Allergies (multiline); Conditions (multiline); Vet name; Vet phone (phone keyboard); Insurance; Notes (multiline); Coat picker (5 swatches) with card preview.
- **Validation:** name 1–40; all text ≤ listed caps Doc 4; birth date ≤ today; photo pipeline limits.
- **Actions:** Save (primary), Cancel. Save creates pet + owner member in one batch (OP-3).

### SCR-10: Preventive form
- **Purpose:** add/edit preventive record and Mark done mode. **Entry:** records section Add / Mark done, Coming up chip, Add sheet.
- **Fields:** type segmented Vaccine / Deworming / Tick & flea; Vaccine name* (hidden for other types); Done date* (≤ today); Interval months* (1–60, prefilled 12/3/1); Next due* (auto = addMonths(done, interval), editable, ≥ done); Note.
- **Mark done mode:** title "Mark done"; done date today; same interval; next due computed; Save creates new record (never edits old).
- **Actions:** Save, Delete (edit only, confirm).

### SCR-11: Visit form (kind: hospital | emergency | grooming)
- **Purpose:** add/edit visit records. **Entry:** records sections, Add sheet, Home tiles +.
- **Header:** title by kind: "Hospital visit", "Emergency", "Grooming"; kind fixed by entry.
- **Common fields:** Date* (≤ today); Time (emergency only, optional).
- **Hospital:** Reason* / what was wrong; Clinic; Doctor; What was done; Outcome; Follow-up date; Notes; Medicines list.
- **Emergency:** What happened* (placeholder "e.g. Ate something, mouth went bubbly"); Hospital/Clinic; Doctor; Symptoms; What was done; Outcome; Follow-up date; Notes; Medicines list.
- **Grooming:** Groomer or shop; Services chips toggle (Bath, Haircut, Nails, Ears, Teeth, Other) — at least one required or a note; Next groom date (≥ date); Notes. No medicines.
- **Medicines editor:** list of rows; Add medicine opens row fields: Medicine name* (≤60); Dose (≤40); How given segmented Oral / Injection / Topical / Other; Frequency (≤40); Days (1–365, optional); What it did / response (≤200, multiline). Remove row. Max 10 → Add disabled with "Up to 10 medicines".
- **Validation:** required fields inline; follow-up ≥ visit date; next groom ≥ groom date.
- **Actions:** Save, Delete (edit).

### SCR-12: Lab form
- **Fields:** Date* (≤ today); Test name*; Value; Unit (picker with common units, plus "Other / Custom" for typed text); Reference range; Note. Max lengths per Doc 4. Save/Delete.

### SCR-13: Weight form
- **Fields:** Date* (≤ today); Weight* decimal > 0, shown in current unit, stored kg (2 decimals); Note. Same-date existing entry → confirm "Replace the weight?" with the date and saved weight in the message. The date of a saved entry is locked. Save/Delete.

### SCR-14: Records timeline
- **Purpose:** cross-dog timeline and filter destination from Home tiles. **Entry:** tab, tiles, Coming up See all.
- **Layout:** title "Records"; horizontal filter chips: All, Preventive, Hospital, Emergency, Grooming, Labs, Weight; list grouped by month, rows with date, dog photo/name, type badge, short summary; row tap → dog records (section).
- **States:** loading; empty per filter ("No lab results yet."); offline; error.
- **Data:** merged events from all active pets' four subcollections; sorted date desc then createdAt desc; filter type chip maps to kinds.

### SCR-15: Settings
- **Elements:** title "Settings"; Account card (display name edit inline, email read-only); Units segmented kg | lb; Reminders toggle + status line (permission denied hint, next reminder count); About (version, Colicare); Sign out button (destructive outline). No avatar on Home.
- **States:** sign-out pending dialog; dirty name save; offline name save allowed (queued).

### SCR-16: Share & co-parent sheet
- **Purpose:** invite and owner controls. **Entry:** Records Shared with / overflow Share.
- **Layout:** bottom sheet, title "<Dog> · Shared with"; member rows (owner "You · Creator", co-parent name · "Co-parent"); state 1 of 2 or 2 of 2; if 1 of 2: invite block: no active code → "Create invite code" (online); active → code in large monospaced-like bold with letter spacing, "Expires in 23 h", buttons "Send invite code" (share sheet), "Copy code", "New code" (replaces), "Revoke"; if 2 of 2: note "This dog is shared with 1 co-parent. Remove them to invite someone else."; owner-only Remove beside co-parent (confirm); owner-only "Delete dog" at bottom (confirm).
- **States:** offline (create disabled with hint), creating, error, active, used, revoked.
- **Share message:** `Join Papu on Colicare. Invite code: ABCD2345KJ. Expires in 24 h.`

### SCR-17: Join with code
- **Purpose:** join a shared dog. **Entry:** Dogs, Add sheet, Home empty state.
- **Elements:** back; title "Join with code"; explanation "Ask the dog's owner for the 10-character code."; input (auto uppercase, strips spaces and dashes, max 10, letter-spaced); primary "Join"; busy state; inline error; offline hint.
- **Errors:** invalid format "Enter the 10-character code."; not found/revoked "That code doesn't work. Ask for a new one."; expired "That code has expired. Ask for a new one."; used "That code was already used."; own dog "You're already on this dog."; cap "This dog already has 2 furparents."; offline "Joining needs internet. Try again when you're online."; success toast "You joined <name>" → Home.

### SCR-18: Global states
- Offline banner: slim cream strip under the header or top safe area on all app screens while offline, text "Offline. Changes save here and sync when you're back."; hides when connected.
- Permission-denied: sign out + sign-in screen with one-time banner "You no longer have access to these records."
- Toast: bottom above tab bar, 2.5 s, dark coal background, white text ("Saved", "Deleted", "Code copied", "You joined Papu").
- Skeleton: cream blocks matching card/rows, no spinners on list screens.

---

# PART B: UI/UX DESIGN BRIEF

## 1. Design Intent

### 1.1 Product Feel

- **Warm:** cream paper, rounded shapes, a dog mascot. Not clinical.
- **Personal:** one card per dog, like a wallet of pet IDs.
- **Calm:** lots of cream space, charcoal text, one red signal color.
- **Dependable:** records readable at a glance, offline banner never alarming.

### 1.2 Design Principles

1. **Card is the dog.** Card face carries only identity basics; health lives behind the tap.
2. **One red meaning.** Red marks medical/overdue, not decoration or normal buttons.
3. **Paper panels over heavy chrome.** 1 px edges and chunky pill shadows; no glassmorphism, no neon.
4. **Thumb zones.** Tab bar, sheet actions, and save buttons sit at the bottom.
5. **Every state written.** Empty, loading, offline, error, forbidden each have copy.

### 1.3 Default Style Direction

- **Style:** rounded, friendly, soft paper; light only.
- **Navigation:** floating pill bottom bar with center +.
- **Inspiration:** `pet care.html` (login scene), Card manager reference image (credit-card card shape and info layout), Syncore auth flow.
- **Avoid:** purple gradients, drop shadows on text, more than one accent, emoji labels, uppercase tracked labels, passport-style tables.

---

## 2. Color System

### 2.0 Palette Selection

- **Palette chosen:** from `pet care.html` / `Syncore log in.html` (same file, 37,285 bytes).
- **Decided by:** User ("use this color pallete, the login page of the app").
- **Contrast checked:** yes via WCAG formula in `src/theme/contrast.ts` tests (body text ≥ 4.5:1, UI borders/icons ≥ 3:1).
- **Theme order:** light only (no dark theme in v1).

### 2.1 Light Theme (only theme)

| Token | Role | Hex | Usage |
|---|---|---|---|
| `--bg` | App background | `#F6F4F0` | Screens |
| `--bg-glow` | Login radial/linear gradient | `#FFFFFF` → `#F7F1EF` / `#F4F3EE` / `#EDF1F3` / `#F3EFF4` | Login screen only |
| `--surface` | Cards, panel | `#FFFEFC` | Cards, sheets, tab bar |
| `--panel` | Login panel gradient | `#FFFFFF` → `#FDFBF9` 60% → `#F9F8FA` | Login panel |
| `--surface-2` | Chart header, pressed rows | `#F3F1ED` | Chart header, pressed state |
| `--field` | Inputs | `#F8F6F3` | Text inputs |
| `--border` | Hairlines | `#ECE9E4` | Row dividers, chart lines |
| `--edge` | Outlines, pill shadow | `#DEDAD4` | Input border, outline button shadow |
| `--shade` | Charcoal pill shadow | `#CFCAC3` | Primary button 5 px bottom shadow |
| `--text` | Primary text | `#2A2524` | Headings, body |
| `--text-muted` | Secondary text | `#6B6561` | Hints, labels, secondary |
| `--primary` | Primary action | `#2F2928` | Charcoal buttons, active tab pill |
| `--on-primary` | Text on primary | `#FFFFFF` | Button label |
| `--signal` | Medical red | `#D14D56` | Cross icon, ECG, emergency badges, overdue fills (not small text) |
| `--signal-ink` | Red text | `#A3262E` | Overdue text, emergency text labels |
| `--signal-soft` | Red tint | `#FBEAEB` | Emergency chip background, overdue pill background |
| `--success` | Up to date | `#2F7D5B` | Up-to-date text/icons |
| `--success-soft` | Success tint | `#E7F3EC` | Up-to-date pill background |
| `--warning` | Due soon | `#9A5B00` | Due-soon text/icons |
| `--warning-soft` | Warning tint | `#FCF2E3` | Due-soon pill background |
| `--danger` | Errors, destructive | `#B42318` | Error text, delete actions |
| `--danger-soft` | Error tint | `#FCEBE9` | Error banners |
| `--focus` | Focus ring | `#7D8BA0` | 3 px focus outline |
| `--heart` | Pet hearts | `#E5757C` | Login heart burst only |

Server-login HTML mapping: `--pearl` → `--surface`; `--ink` → `--text`; `--mute` → `--text-muted`; `--line` → `--border`; `--coal` → `--primary`; `--med` → `--signal`.

### 2.2 Dark Theme

N/A: light-only v1 (A6). Add later with the same semantic tokens; login scene keeps its own fixed colors.

### 2.3 Dog Coat Themes (card gradients, white text)

| Coat | Gradient | Accent use |
|---|---|---|
| Charcoal | `#2F2928` → `#473B38` | Default, Papu-style classic |
| Berry | `#8E2733` → `#B83A49` | Warm pink-red card |
| Sky | `#3F5878` → `#55749A` | Blue-grey card (echoes dog eye blue `#6F86A8`) |
| Oak | `#6B4A2E` → `#8A6444` | Brown card |
| Sage | `#3F5E4A` → `#52755D` | Green card |

- White card text must meet 4.5:1 on the gradient; test each coat with `contrast.ts`; bottom info strip sits on a `rgba(0,0,0,0.22)` scrim for extra margin.
- Card details: rounded 24 px, height ~200 px, 20 px padding, subtle inner border `rgba(255,255,255,0.14)`, soft outer shadow `0 10px 24px rgba(47,41,40,0.18)`.
- Brand row: paw mark in a small circle + "Colicare" 13 px bold, top-left. Photo: 64 px circle top-right with `--surface` 2 px ring. Name 24 px Nunito 900. Identity line 13 px 500 at 85% white. Bottom info strip: three columns (Breed, Born, Weight), labels 10 px 700 at 75% white uppercase tracked 0.6, values 13 px 700 white, single-line ellipsis. With several breeds the strip wraps instead.

### 2.4 Color Rules

- Text contrast ≥ 4.5:1 (≥ 3:1 for ≥ 24 px bold or UI borders). `#D14D56` is fill/icon only; use `#A3262E` for red text on light backgrounds.
- State = icon or text + color, never color alone (Overdue, Due soon, Up to date, Emergency badge).
- One primary (charcoal) pill per view; no second filled accent button.

---

## 3. Typography

Font: **Nunito** (weights 500/700/900 via `@expo-google-fonts/nunito`), fallback system sans. Load at root before the first text is drawn, for at most 3 s; then login falls back to the system font. Android keeps the first measured width, so text drawn before the font loads is cut off.

| Style | Weight | Size / line height | Use |
|---|---|---|---|
| Display | 900 | 30 / 36 | Login title "When's my next shot?" |
| H1 | 900 | 28 / 34 | Screen titles (Home greeting 24/30) |
| H2 | 900 | 22 / 28 | Section titles (Coming up, Preventive care) |
| H3 | 700 | 17 / 23 | Card titles, row titles |
| Body | 500 | 16 / 22 | Main text, inputs |
| Body strong | 700 | 16 / 22 | Button labels, names |
| Label | 700 | 13 / 18 | Form labels, chips |
| Small | 500 | 12 / 16 | Hints, dates, timestamps |
| Overline | 700 | 10 / 14, +0.6 tracking | Card field labels only (Breed, Born, Weight) |

- Max line length ~60 characters on phone.
- Numbers in card info and weights use fontVariant tabular if available; minimum text 12 px, inputs 16 px (prevents iOS zoom).

---

## 4. Spacing, Layout, Radius

- Spacing (4 px base): 4, 8, 12, 16, 20, 24, 32, 48.
- Screen padding: 20 px horizontal; 16 px top safe area + 12 px.
- Radius: pill 999; input 999 (height 56); card 24; panel 32 (login 36); sheet top corners 32; chip 999; small badge 8; photo circle.
- Borders: 1 px `--border` / `--edge`; shadows: primary pill `0 5px 0` shade, Google pill `0 5px 0` edge, sheet `0 -12px 40px rgba(0,0,0,0.12)`, card per coat.
- Grid: single column phone; 2×2 tiles gap 12; tab bar height 64 + bottom inset, floating with 12 px side margin.

---

## 5. Theming

- Single light theme; no theme switch.
- OS dark mode does not change app colors in v1 (documented choice); status bar dark content on cream.
- All colors via tokens; no raw hex in components except coat definitions.

---

## 6. Components

- **CMP-1 Pill buttons:** variants primary (coal fill, white text, 5 px shade shadow), outlined/Google (surface, 2 px edge, text color, 5 px edge shadow), link (underlined text, 44 px min height), ghost, destructive text (`--danger`); min height 56 for main, 48 for secondary; states default/pressed (scale 0.96)/disabled 0.65/busy (spinner + label kept); one primary per view.
- **CMP-2 Inputs:** 56 px round field, `--field` bg, `--edge` border, placeholder `--text-muted`, 22 px horizontal padding; focus 3 px `--focus` outline offset 2; error border `--danger` + message below; label above in Label style (or placeholder-only on login to match mockup, with accessibilityLabel); password Show/Hide button; multiline rounded 20 px (not pill) min height 96.
- **CMP-3 DogCard:** as §2.3; press states; disabled/missing photo monogram; states: normal, loading skeleton, compact list variant for Dogs/Add sheet dog picker.
- **CMP-4 Section card:** surface, 1 px border, 20–24 radius, 20 px padding; title row with + action; empty line.
- **CMP-5 Bottom pill tab bar:** floating surface pill, 1 px edge, 5 labels; active = coal pill with white icon+label; inactive = muted icon only for Home/Dogs/Records/Settings; center + is a 48 px charcoal circle raised above bar. 44 px hit targets. Safe-area bottom inset.
- **CMP-6 Bottom sheet:** overlay `rgba(42,37,36,0.45)` (tap to close except destructive), rounded top 32, drag handle 36×4, max height 90%, scrollable content, pinned footer with primary button, keyboard-avoiding; `KeyboardAvoidingView` + scroll.
- **CMP-7 Chips/filters:** pill; default surface + edge border + text; selected coal fill + white text; status pills: success (`--success-soft` bg, `--success` text), warning, overdue (`--signal-soft`, `--signal-ink`), emergency badge (red cross icon + "Emergency").
- **CMP-8 Date fields:** read-only pill field showing formatted date (`Jul 12, 2026`); opens an in-app calendar dialog (month and year arrows, selected day as a coal pill, Cancel / OK); clear button where optional; in-app time picker for emergency.
- **CMP-9 Segmented control:** rounded 999 track `--surface-2`; selected segment coal pill white text; used for sex, units, preventive type, how given.
- **CMP-10 Medicine editor (CMP-9 subcomponent):** list rows with name + compact summary (dose · frequency · response), edit/remove; Add medicine dashed-outline pill; expanded row inside a surface-2 rounded card with fields and Save medicine / Cancel.
- **CMP-11 Weight chart:** SVG line (`--primary` 2.5 px, rounded caps) + circles on latest point, `--border` horizontal gridlines at 3 levels, min/max/date labels in Small; empty state; single-point dot.
- **CMP-12 States:** skeleton (surface-2 blocks with 1.2 s opacity pulse, respects reduced motion); empty (paw mark + title + one line + optional primary button); error banner (`--danger-soft` bg, `--danger` text, 16 radius, icon); offline banner slim (`--warning-soft` bg, `--warning` text, no action); toast.
- **CMP-13 Invite sheet block:** code displayed in a dashed-border surface-2 box, 22 px Nunito 900, letter spacing 4; expiry line; buttons stack.
- **CMP-14 Switches/toggles:** track `--edge` off, `--primary` on; 44 px row target.
- **CMP-15 Photo picker avatar:** 96 px circle with camera badge; tap opens action sheet (Choose photo, Remove photo).

---

## 7. Icons, Imagery, Motion

- **Icons:** `@expo/vector-icons` Ionicons outline, 22 px default, 1.5–2 px stroke; always paired with label in tab bar; icon-only buttons need accessibilityLabel.
- **Imagery:** login dog SVG from `pet care.html` (port to `LoginDog` component from Syncore, recolored to HTML look); Google G asset; notification icon; dog photos from user library. Decorative art hidden from accessibility (`accessibilityElementsHidden`).
- **Motion:** press scale 0.96 (150 ms); sheet slide 250 ms ease-out; deck spring on release (stiffness ~180, damping ~20) with only translate/rotate; login dog arrive/breathe/heart burst only on login; all motion disabled under `prefers-reduced-motion` / Reduce Motion.

---

## 8. Navigation Specification

- Flutter/no sidebar: mobile bottom bar only (see §6 CMP-5).
- Tab bar stays visible on Home, Dogs, Records, Settings; hidden on auth, Medical records (stacked), Add sheet, form sheets, Join with code (full screen with Back).
- Center + opens sheet; it is a button, not a route; accessible label "Add record".
- Active tab tracked by route group; hardware Back on tabs returns to Home first then exits.
- Deep link `colicare://pets/<id>/records` opens records if signed in; signed out redirects to Sign in.

---

## 9. Responsive Behavior

| Element | 360 px width | 390 px width | ≥ 430 px |
|---|---|---|---|
| Screen padding | 16 px | 20 px | 20 px, content max 480 |
| Dog card height | 188 px | 200 px | 208 px |
| Tiles | 2 columns, 12 gap | 2 columns | 2 columns |
| Tab bar | icons + short labels, 8 px gap | labels + active pill | labels + active pill |
| Bottom sheet | full width | full width | rounded top, full width up to 520 centered? keep full width max 520 |

- No horizontal scrolling of pages. Tap targets ≥ 44×44, spacing ≥ 8 px.
- Text scale 200%: rows wrap vertically, card height grows (minHeight not fixed), chart labels allow two lines.

---

## 10. Accessibility

- Contrast: text 4.5:1, large text/UI 3:1; automated token test via `contrast.ts`.
- Every input has label/accessibilityLabel, error text connected via `accessibilityLiveRegion="polite"`; banners use `accessibilityRole="alert"`.
- Buttons expose role, label, disabled/busy state; tab bar items expose selected state.
- Card deck: swipe is not the only way — "Next dog" button in the page indicator row (chevrons) for switch access.
- Charts: `accessibilityLabel` with text summary; data also listed as rows.
- Motion respects reduce motion; focus order top to bottom; modal sheets trap focus (RN modal does by default).

---

## 11. Content and Copy (key strings)

| Location | Copy |
|---|---|
| Sign in title / subtitle | "When's my next shot?" / "Log in to see upcoming vaccines and every pet's health history." |
| Sign in buttons | "Continue with Google", "Use email instead", "Log in", "Forgot password?", "New here? Create an account" |
| Sign in messages | "Signing in." / "Demo only…" never used; errors: "You're offline. Connect to sign in." / "Google sign-in isn't set up yet" / "Email or password is incorrect. If you joined with Google, use Continue with Google." / "This sign-in method isn't turned on yet." |
| Register | "Create your account", "Create account", "Already have an account? Log in"; helper "8 to 128 characters." |
| Reset | "Reset your password", "Send reset link", "If an account exists for that email, a reset link is on the way.", "Back to sign in" |
| Greeting | "Good morning, {name}", "Good afternoon, {name}", "Good evening, {name}" |
| Home empty | "No dogs yet" / "Add your first dog to start its health record." |
| Coming up | "Coming up" / "See all" / "Nothing due. Enjoy the cuddles." / statuses "Overdue", "Today", "Due soon", "Up to date" |
| Tiles | "Hospital visits", "Emergency", "Lab results", "Grooming", "Weight trend", empty "None yet" |
| Card info labels | "BREED", "BORN", "WEIGHT" (overline); values "Age unknown", "No weight yet" |
| Records sections | "Basics", "Preventive care", "Grooming", "Emergency", "Hospital visits", "Lab results", "Weight" |
| Preventive | "Vaccine", "Deworming", "Tick & flea", "Last done", "Next due", "Mark done", "Interval (months)", "Next due date" |
| Grooming | "Last groom", "Add groom", "Groomer or shop", "Services", "Next groom", "Bath", "Haircut", "Nails", "Ears", "Teeth", "Other" |
| Emergency | "Add emergency", "What happened", "e.g. Ate something, mouth went bubbly", "Hospital or clinic", "Doctor", "Symptoms", "What was done", "Outcome", "Follow-up date", "Medicines", "Add medicine", "Medicine name", "Dose", "How given", "Oral", "Injection", "Topical", "Other", "Frequency", "Days", "What it did" |
| Hospital | "Add hospital visit", "Reason for visit", "Clinic", "Doctor", "What was done", "Outcome", "Follow-up date", "Notes" |
| Labs | "Add lab result", "Test name", "Value", "Unit", "Choose a unit", "Other / Custom", "Custom unit", "Reference range", "Note" |
| Weight | "Add weight", "Weight (kg)" / "Weight (lb)", "Replace the weight?" |
| Share | "Shared with", "Just you", "You and {name}", "{n} of 2 furparents", "Create invite code", "Send invite code", "Copy code", "New code", "Revoke", "Expires in {h} h", "Remove {name}", "Delete {dog}" |
| Share message | "Join {dog} on Colicare. Invite code: {CODE}. Expires in 24 h." |
| Join | "Join with code", "Ask the dog's owner for the 10-character code.", "Join", errors as SCR-17 |
| Invite errors | "Sending an invite needs internet." / "Joining needs internet. Try again when you're online." |
| Offline banner | "Offline. Changes save here and sync when you're back." |
| Sign-out dialog | "Sign out anyway?" / "Some changes haven't synced yet. They may be lost." / "Cancel" / "Sign out" |
| Generic error | "Something went wrong. Please try again." |
| Save error | "Couldn't save. Check your connection and try again." |
| Delete confirm | "Delete {dog}?" / "Its records will be hidden for both furparents. This can't be undone in the app." / "Delete dog" |
| Removed member | "You no longer have access to these records." |
| Unavailable dog | "This dog is no longer available." |
| Reminder hint | "Allow notifications in phone settings to get due-date reminders." |
| Toasts | "Saved", "Deleted", "Code copied", "You joined {dog}", "Invite code created" |

Capitalization: sentence case everywhere except the card overline labels. Errors never blame the user. Destructive confirms name the item and loss.

---

## 12. Design Deliverables and Handoff

- Design tokens: `src/theme/tokens.ts` + typography + contrast tests.
- Build order for screens: Sign in → Home → Medical records (Preventive, Emergency) → Share/Join → rest.
- Definition of done per screen: matches spec; all states; 360 and 390 widths; text scale; accessibility labels; tokens only.

---

# DOC 4: BACKEND SCHEMA

## 1. Overview

### 1.1 Summary

Backend is **Cloud Firestore** in Native mode (Spark plan) plus **Firebase Auth**. There is no application server and no Cloud Functions. Data is a set of top-level collections (`users`, `pets`, `invites`) and four record subcollections plus one membership subcollection under each pet. Authorization, the 2-furparent cap, and the invite lifecycle are enforced in **Firestore Security Rules**; the client is trusted only for field validation that rules mirror.

### 1.2 Schema Goals

| ID | Goal | Source | Met by |
|---|---|---|---|
| SG-1 | A dog is readable only by its members (max 2) while not soft-deleted | NFR-2, FR-20 | `memberUids` array on pet, read rules with `get(petId)` |
| SG-2 | Owner-only actions (invite, revoke, remove, delete dog) | FR-6, FR-18, FR-20 | Rules compare `request.auth.uid` to `ownerId` / `createdBy` |
| SG-3 | Invite is 10 chars, 24 h, single use, owner-scoped | FR-18, FR-19 | `invites/{code}` + `pets.pendingInviteCode` + `getAfter` checks |
| SG-4 | Concurrent offline edits merge per field; same field last write wins | A9, ADR-8 | Partial `updateDoc` calls; `updatedBy`/`updatedAt` per record |
| SG-5 | Date-only values never shift across time zones | ADR-4 | `YYYY-MM-DD` string fields, validated by regex |
| SG-6 | Pet document stays under Firestore 1 MiB limit | A11, FAIL-4 | Photo data URL cap 600,000 chars + field length caps |
| SG-7 | Cheap common reads on Spark | NFR-4, ADR-6 | One `array-contains` query for pets; per-pet subcollection listeners; composite indexes listed |

### 1.3 Assumptions and Open Questions

All in G.2. No open questions. Design notes that differ slightly from earlier chat notes:

- **Current weight is not stored on the pet document.** It is derived from the latest `weights` entry (already loaded by the records listener), so there is one source of truth.
- **Weight doc ID is the date** (`weights/{YYYY-MM-DD}`). "One weight per date" becomes structural; the replace confirmation in SCR-13 is a plain `setDoc(merge: true)`.
- **Invite join needs a `pendingInviteCode` field on the pet** so rules can prove an invite was used without a query.

### 1.4 Expected Data Volume

| Collection | Per user / pet | Soft cap | Notes |
|---|---|---|---|
| `users` | 1 per account | 1,000 accounts yr-1 | Tiny docs |
| `pets` | 1–5 active, up to 10 | 10 per account | ~0.6 MB max with photo; typical < 200 KB |
| `pets/{id}/members` | 1–2 | 2 | Enforced by rules |
| `pets/{id}/preventive` | tens | 500 per pet (soft) | One row per done event |
| `pets/{id}/visits` | tens | 500 per pet (soft) | Hospital, emergency, grooming in one collection |
| `pets/{id}/labs` | tens | 500 per pet (soft) | One doc per test |
| `pets/{id}/weights` | up to ~52/yr | 500 per pet (soft) | One doc per date |
| `invites` | 0–1 active per pet | unbounded, purged by owner action | No auto-delete job on Spark; inactive docs remain |

Spark daily quotas: 50k reads, 20k writes, 20k deletes, 1 GiB stored. Target usage: a two-phone active day is a few hundred reads. Rules `get`/`getAfter` calls are billed as reads.

---

## 2. Conventions

- **Paths:** collection/doc in code as `pets/{petId}`, subcollection as `pets/{petId}/preventive/{recordId}`. All path builders live in `src/lib/paths.ts`; no raw string paths in screens.
- **IDs:** Firestore auto IDs for pets and records (`collection(db, path)` then `doc()` / `addDoc`); pet IDs passed into the creator's first member doc. Invite ID = the code itself. Weight ID = `date` (`YYYY-MM-DD`). Member ID = `uid`.
- **Date-only fields:** string `YYYY-MM-DD` in device-local calendar. Validated by rules regex `^\d{4}-\d{2}-\d{2}$` and by client date parser (must be a real date).
- **Timestamps:** Firestore `Timestamp` via `serverTimestamp()` for `createdAt`, `updatedAt`, `deletedAt`, `usedAt`. `expiresAt` is the one client-computed timestamp: `Timestamp.fromMillis(now + 24h)` at invite creation, because rules compare it to `request.time`. Checks like `updatedAt == request.time` also hold for offline-queued writes: the server resolves `serverTimestamp()` at the moment it evaluates the queued write, so both sides equal that server time.
- **Optional fields:** omitted or `null`; lists are always arrays (default `[]`) so rules can check size without existence guards.
- **Strings:** trimmed client-side; per-field max lengths below; rules cap the length of the largest free-text fields and the photo string.
- **Audit fields:** every pet and record has `createdBy`, `createdAt`, `updatedBy`, `updatedByName`, `updatedAt`. Members carry their own `displayName` and `email` captured at join. Record writes always set `updatedBy = request.auth.uid`, `updatedAt = serverTimestamp()`.
- **Naming:** camelCase fields; enum values snake_case (`tick_flea`).

---

## 3. Entity Relationship Overview

### 3.1 Diagram

```
users/{uid}
   │ (owner/creator, member)
   ▼
pets/{petId} ──1─*── pets/{petId}/members/{uid}
   │  │
   │  ├──1─*── pets/{petId}/preventive/{recordId}
   │  ├──1─*── pets/{petId}/visits/{recordId}
   │  ├──1─*── pets/{petId}/labs/{recordId}
   │  └──1─*── pets/{petId}/weights/{date}
   │
   └── referenced by invites/{code} (at most one active per pet via pets.pendingInviteCode)
```

Firestore has no joins. A record's owning pet comes from its path. A user's dogs come from `pets.where('memberUids', 'array-contains', uid).where('deletedAt', '==', null)`.

### 3.2 Relationship Summary

| From | To | Cardinality | Foreign key | Notes |
|---|---|---|---|---|
| User | Pet | 1 → 0..10 | `pets.memberUids[]`, `pets.ownerId` | Owner creates; co-parent joins via invite |
| Pet | Member | 1 → 1..2 | `members/{uid}` | Max 2 enforced by rules; each member's `uid` is in `memberUids` |
| Pet | Invite | 1 → 0..1 active | `invites.petId`, `pets.pendingInviteCode` | Invite is single use; old invites stay with `status: 'used'` or are deleted on revoke |
| Pet | Preventive / Visit / Lab / Weight | 1 → 0..* | parent path | No cross-pet references |
| User | Invite | 1 → 0..* | `invites.createdBy`, `invites.usedBy` | Only owner creates; joiner is recorded |

---

## 4. Table Definitions

Notation: `Req` = required on create. `Opt` = optional (may be absent or null). Length limits are in characters unless noted.

### TBL-1: `users/{uid}`

| Field | Type | Req | Constraints / Notes |
|---|---|---|---|
| `uid` | string | Req | Equals document ID |
| `displayName` | string | Req | 1–80, trimmed |
| `email` | string | Req | ≤ 254, stored as entered (normalized lowercase) |
| `preferredUnit` | string | Req | `kg` \| `lb`; default `kg` |
| `remindersEnabled` | bool | Req | Default `true` |
| `createdAt` | timestamp | Req | `serverTimestamp()` |
| `updatedAt` | timestamp | Req | `serverTimestamp()` |

Rules: read/update only `request.auth.uid == uid`; create allowed on first sign-in with matching uid and only the fields above; no delete.

### TBL-2: `pets/{petId}`

| Field | Type | Req | Constraints / Notes |
|---|---|---|---|
| `name` | string | Req | 1–40 trimmed |
| `photoDataUrl` | string \| null | Opt | `data:image/jpeg;base64,...`, ≤ 600,000 chars (TYPICAL < 100,000) |
| `breed` | string | Opt | ≤ 60; several breeds are joined with ` × ` |
| `sex` | string | Req | `male` \| `female` \| `unknown`; default `unknown` |
| `birthDate` | string \| null | Opt | `YYYY-MM-DD`, not after today (client validates) |
| `color` | string | Opt | Coat color description, ≤ 60 |
| `microchip` | string | Opt | ≤ 40 |
| `sterilized` | bool | Req | Default `false` |
| `allergies` | string | Opt | ≤ 500 |
| `conditions` | string | Opt | ≤ 500 |
| `vetName` | string | Opt | ≤ 80 |
| `vetPhone` | string | Opt | ≤ 30 |
| `insurance` | string | Opt | ≤ 120 |
| `notes` | string | Opt | ≤ 1,000 |
| `coat` | string | Req | `charcoal` \| `berry` \| `sky` \| `oak` \| `sage`; default from pool |
| `ownerId` | string | Req | Creator uid; immutable |
| `memberUids` | string[] | Req | `[ownerId]` on create; 1–2 entries; only rules/transactions change it after create |
| `pendingInviteCode` | string \| null | Req | `null` default; set to active invite code by owner batch; cleared on use/revoke |
| `deletedAt` | timestamp \| null | Req | `null` default; owner soft delete sets `request.time` |
| `createdBy` | string | Req | `ownerId` |
| `createdAt` | timestamp | Req | `serverTimestamp()` |
| `updatedBy` | string | Req | uid of the writer |
| `updatedByName` | string | Req | Display name of writer |
| `updatedAt` | timestamp | Req | `serverTimestamp()` |

Soft cap: 10 active (non-deleted) pets per account. Field sum besides photo ≤ ~4 KB so doc stays < 620 KB (limit 1 MiB).

Invariants: `memberUids` contains `ownerId` always; `memberUids` has no duplicates; `createdBy == ownerId`; `ownerId`, `createdBy`, `createdAt` immutable. Editable basics by any member while active: all fields except `ownerId`, `memberUids`, `pendingInviteCode`, `createdBy`, `createdAt`, `deletedAt`. Delete dog = update setting `deletedAt` (owner only), not `delete`.

### TBL-3: `pets/{petId}/members/{uid}`

| Field | Type | Req | Constraints / Notes |
|---|---|---|---|
| `uid` | string | Req | Equals doc ID |
| `role` | string | Req | `owner` \| `member`; immutable |
| `displayName` | string | Req | 1–80 captured at create/join |
| `email` | string | Req | Captured at create/join; visible only to members of that pet |
| `joinedAt` | timestamp | Req | `serverTimestamp()` |
| `inviteCode` | string \| null | Req | `null` for owner; 10-char code for co-parent |

Create: owner doc created in the same batch as the pet by the creator (`memberUids == [uid]`); co-parent doc created in join transaction (`uid` = joiner, role `member`). No direct updates or deletes except owner removal batch. (Stale name after rename is FAIL-9.)

### TBL-4: `pets/{petId}/preventive/{recordId}`

| Field | Type | Req | Constraints / Notes |
|---|---|---|---|
| `type` | string | Req | `vaccine` \| `deworming` \| `tick_flea` |
| `name` | string | Cond | Required 1–60 when `type == vaccine` (e.g. "Rabies", "DHPPi"); empty for others |
| `doneDate` | string | Req | `YYYY-MM-DD`; not after today (client validates) |
| `intervalMonths` | int | Req | 1–60; defaults vaccine 12, deworming 3, tick & flea 1 |
| `nextDueDate` | string | Req | `YYYY-MM-DD`; ≥ `doneDate`; default `addMonths(doneDate, intervalMonths)` |
| `note` | string | Opt | ≤ 500 |
| `createdBy` | string | Req | uid |
| `createdAt` | timestamp | Req | `serverTimestamp()` |
| `updatedBy` | string | Req | uid |
| `updatedByName` | string | Req | Display name of writer |
| `updatedAt` | timestamp | Req | `serverTimestamp()` |

Vaccines are tracked by `name`, ignoring capitals and extra spaces, so a new Rabies shot never hides an overdue DHPPi shot (approved 2026-12-26). "Type" below means one vaccine name, deworming, or tick & flea. "Last done" per type = record with greatest `doneDate`, tie-break greatest `createdAt`. "Next due" per type = the `nextDueDate` of that same latest record (see U-3 in §6). Mark done creates a new record; old records stay. Edit/delete allowed for both members.

### TBL-5: `pets/{petId}/visits/{recordId}` (kind: hospital | emergency | grooming)

Common fields:

| Field | Type | Req | Constraints / Notes |
|---|---|---|---|
| `kind` | string | Req | `hospital` \| `emergency` \| `grooming`; immutable after create |
| `date` | string | Req | `YYYY-MM-DD`; not after today |
| `time` | string \| null | Opt | `HH:mm` 24-hour; used by emergency only |
| `notes` | string | Opt | ≤ 1,000 |
| `createdBy` / `createdAt` / `updatedBy` / `updatedByName` / `updatedAt` | audit | Req | As TBL-4 |

Hospital fields: `reason` (string, Req, ≤ 300 — "reason for visit / what was wrong"), `clinic` (Opt, ≤ 100), `doctor` (Opt, ≤ 80), `treatment` (Opt, ≤ 1,000 — "What was done"), `outcome` (Opt, ≤ 500), `followUpDate` (Opt, `YYYY-MM-DD`, ≥ `date`), `medicines` (array, Req, 0–10).

Emergency fields: `whatHappened` (string, Req, ≤ 500), `clinic` (Opt, ≤ 100), `doctor` (Opt, ≤ 80), `symptoms` (Opt, ≤ 500), `treatment` (Opt, ≤ 1,000), `outcome` (Opt, ≤ 500), `followUpDate` (Opt, date ≥ `date`), `medicines` (array, Req, 0–10).

Grooming fields: `groomer` (Opt, ≤ 80), `services` (string[], Req when `notes` empty; values `bath` \| `haircut` \| `nails` \| `ears` \| `teeth` \| `other`; at least one item or non-empty `notes`), `nextGroomDate` (Opt, `YYYY-MM-DD`, ≥ `date`), `medicines` omitted or `[]`.

Medicine item (map inside `medicines`):

| Field | Type | Req | Constraints |
|---|---|---|---|
| `name` | string | Req | 1–60 |
| `dose` | string | Opt | ≤ 40 |
| `route` | string | Opt | `oral` \| `injection` \| `topical` \| `other` |
| `frequency` | string | Opt | ≤ 40 |
| `days` | int \| null | Opt | 1–365 |
| `response` | string | Opt | ≤ 200 — "What it did" |

No subcollection for medicines; array keeps read cost at one doc per visit and the max of 10 keeps docs small. "Last groom" = latest grooming visit by `date`, tie-break `updatedAt`.

### TBL-6: `pets/{petId}/labs/{recordId}`

| Field | Type | Req | Constraints / Notes |
|---|---|---|---|
| `date` | string | Req | `YYYY-MM-DD`; not after today |
| `testName` | string | Req | 1–80 |
| `value` | string | Opt | ≤ 40; free text so "<0.1" is allowed |
| `unit` | string | Opt | ≤ 20 |
| `referenceRange` | string | Opt | ≤ 40 |
| `note` | string | Opt | ≤ 500 |
| audit | — | Req | As TBL-4 |

### TBL-7: `pets/{petId}/weights/{date}`

Document ID = `date` (`YYYY-MM-DD`). Plain `setDoc(..., { merge: true })` replaces the day's value.

| Field | Type | Req | Constraints / Notes |
|---|---|---|---|
| `date` | string | Req | Equals doc ID; `YYYY-MM-DD`; not after today |
| `weightKg` | number | Req | > 0, < 500, stored rounded to 2 decimals (kg) |
| `note` | string | Opt | ≤ 200 |
| audit | — | Req | As TBL-4 |

Display in lb: `kg × 2.20462`, 1 decimal. Unit switch never rewrites data. Chart = last 12 docs ordered by doc ID ascending (= date).

### TBL-8: `invites/{code}`

| Field | Type | Req | Constraints / Notes |
|---|---|---|---|
| `code` | string | Req | Equals doc ID; 10 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (31 symbols) |
| `petId` | string | Req | Immutable |
| `petName` | string | Req | Copied at creation for share/join copy |
| `createdBy` | string | Req | Owner uid; immutable; equals pet `ownerId` |
| `ownerName` | string | Req | Copied at creation |
| `status` | string | Req | `active` → `used` only |
| `createdAt` | timestamp | Req | `serverTimestamp()` |
| `expiresAt` | timestamp | Req | `Timestamp.fromMillis(now + 24 h)`; > `createdAt` |
| `usedBy` | string \| null | Req | `null` on create; joiner uid on use |
| `usedAt` | timestamp \| null | Req | `null` on create; `serverTimestamp()` on use |

No `list`; `get` allowed for any signed-in user who knows the exact code (the joiner must read it before joining). The owner is the only writer of create/delete; any non-owner signed-in user can perform the single `active → used` transition in the join transaction. Codes are generated with `expo-crypto` random bytes mapped without modulo bias and 31^10 ≈ 8.2×10^14 possible values.

---

## 5. Constraints and Integrity Rules

| ID | Constraint | Enforcement | Notes |
|---|---|---|---|
| C-1 | `pets.memberUids` has 1–2 unique uids and always includes `ownerId` | Rules | On create exactly `[uid]`; update cannot touch unless owner admin rule or valid join |
| C-2 | At most one active invite per pet | Rules + batch | `pets.pendingInviteCode` holds active code; creating invite requires pet has 1 member |
| C-3 | Invite single use and 24 h | Rules + transaction | `status == 'active'` and `expiresAt > request.time`; becomes `used` |
| C-4 | Co-parent can only be created through a consumed invite | Rules (`getAfter` chain) | Pet update requires `getAfter(invites/pet.pendingInviteCode).status == 'used'`, `usedBy == uid` |
| C-5 | Non-owner cannot change `ownerId`, `memberUids`, `pendingInviteCode`, `createdBy`, `createdAt`, `deletedAt` | Rules field-diff check | `request.resource.data.diff(resource.data).affectedKeys().hasOnly([...])` |
| C-6 | Soft-deleted pet and all its subcollections unreadable and unwritable | Rules check `get(pet).data.deletedAt == null` | Pet read itself also requires `deletedAt == null` |
| C-7 | Record requires parent pet to exist, be active, and have requester in `memberUids` | Rules (create/update/delete/read) | `get(/databases/$(database)/documents/pets/$(petId)).data.memberUids.hasAny([request.auth.uid])` |
| C-8 | Record `updatedAt`/`updatedBy`/`updatedByName` required on every write | Rules (`request.resource.data.keys().hasAll`) | `updatedAt == request.time` |
| C-9 | Date-only strings are `YYYY-MM-DD` | Rules regex + client `isValidDateOnly` | Regex alone accepts `2026-99-99`; client rejects; rules accept format only |
| C-10 | `medicines` array ≤ 10, each with `name` 1–60 | Rules on create | Edit validation mirrors |
| C-11 | Photo string ≤ 600,000 chars | Rules + client pipeline | Client retries smaller before rejecting |
| C-12 | `users` doc only readable/writable by its owner | Rules | Member docs (which carry email) are readable only by members of that pet |
| C-13 | Weight doc ID equals `date` | Rules on set | `request.auth.uid in pet.memberUids` |
| C-14 | Soft-deleted pets count toward the 10-pet soft cap | Client only | Accepted; not a security rule |

Date arithmetic (`addMonths`): add months to the calendar month; clamp day to last day of the target month (Jan 31 + 1 mo → Feb 28/29; Feb 29 + 12 mo → Feb 28). Implemented in `src/lib/dates.ts` with unit tests.

Cross-document write batches (need online OR queue as atomic local batch; Firestore replays batches in order when online):

| Operation | Writes in one batch/transaction |
|---|---|
| OP-3 Create pet | `set pets/{id}` + `set pets/{id}/members/{uid}` |
| OP-8 Create invite | `set invites/{code}` + `update pets/{id} {pendingInviteCode: code, updatedAt, updatedBy, updatedByName}` |
| OP-9 Revoke invite | `delete invites/{code}` + `update pets/{id} {pendingInviteCode: null, ...}` |
| OP-10 Join (transaction, online only) | `update pets/{id}` `memberUids: [owner, uid]`, `pendingInviteCode: null` + `set members/{uid}` + `update invites/{code}` `{status:'used', usedBy, usedAt}` |
| OP-11 Remove co-parent | `delete members/{coUid}` + `update pets/{id}` `{memberUids: [owner], ...}` |
| OP-5 Soft delete dog | `update pets/{id}` `{deletedAt: serverTimestamp(), updatedAt}` (single doc) |

---

## 6. Enums and Lookup Values

| Enum | Values | Used by |
|---|---|---|
| `sex` | `male`, `female`, `unknown` | Pet |
| `coat` | `charcoal`, `berry`, `sky`, `oak`, `sage` | Pet |
| `role` | `owner`, `member` | Member |
| `unit` | `kg`, `lb` | User preference |
| `preventiveType` | `vaccine`, `deworming`, `tick_flea` | Preventive |
| `visitKind` | `hospital`, `emergency`, `grooming` | Visit |
| `medicineRoute` | `oral`, `injection`, `topical`, `other` | Visit medicine |
| `groomingService` | `bath`, `haircut`, `nails`, `ears`, `teeth`, `other` | Grooming visit |
| `inviteStatus` | `active`, `used` | Invite |

Fixed UI defaults (not stored in Firestore): preventive interval defaults 12 / 3 / 1 months; invite TTL 24 h; invite alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789`; max members 2; max medicines 10; photo cap 600,000 chars; weight cap 500 kg.

---

## 7. Indexes

| ID | Collection | Query | Fields | Reason |
|---|---|---|---|---|
| IDX-1 | `pets` (collection) | My active dogs | `memberUids` array-contains ASC + `deletedAt` ASC | Composite required: array-contains + equality on different field |
| IDX-2 | `invites` (collection) | (none: doc `get` by code) | — | No list queries allowed |
| IDX-3 | subcollections | Full collection listeners per pet | — | Single-field automatic indexes; sort in JS (date strings sort lexicographically) |

`firebase/firestore.indexes.json` carries IDX-1 only. No collection-group queries. All record sorting (date DESC, then `createdAt` DESC) happens in JS over the per-pet snapshot arrays, keeping indexes minimal.

---

## 8. Access Control and Row Security

### 8.1 Rule Helpers (conceptual, implemented in `firebase/firestore.rules`)

```
isSignedIn()        request.auth != null
petPath(petId)      /databases/$(database)/documents/pets/$(petId)
isOwner(pet)        isSignedIn() && pet.data.ownerId == request.auth.uid
isMember(pet)       isSignedIn() && request.auth.uid in pet.data.memberUids
isActive(pet)       pet != null && pet.data.deletedAt == null
isMemberActive(pet) isMember(pet) && isActive(pet)
unchanged(keys)     request.resource.data.diff(resource.data).affectedKeys().hasOnly(keys)  -- plus equality checks for immutable keys
```

Because `get()` on a missing document returns `null`, every rule checks `pet != null` before reading `.data`.

### 8.2 Permission Matrix (final)

| Path / action | Signed out | Signed-in non-member | Member (co-parent) | Owner | Rule notes |
|---|---|---|---|---|---|
| `users/{uid}` get/create/update | Deny | Deny (other uid) | Own uid only | Own uid only | No list; no delete |
| `pets` list/query | Deny | Denied by query filter? Rules are not filters: `list` allowed if `resource.data.memberUids.hasAny([uid]) && resource.data.deletedAt == null` | Own docs only | Own docs only | Client must include both filters (IDX-1) |
| `pets/{id}` get | Deny | Deny | Yes if active member | Yes if active | `isMemberActive(resource)` |
| `pets/{id}` create | Deny | Allow self as owner | n/a | n/a | `ownerId == uid`, `memberUids == [uid]`, `createdBy == uid`, `pendingInviteCode == null`, `deletedAt == null`, valid enums/lengths/photo cap |
| `pets/{id}` update: basics | Deny | Deny | Allow | Allow | Active member; only editable basics + audit keys; immutable keys equal; photo cap; name still valid |
| `pets/{id}` update: soft delete | Deny | Deny | Deny | Allow | `affectedKeys().hasOnly(['deletedAt','updatedAt','updatedBy','updatedByName'])`, `deletedAt == request.time`; only when currently `deletedAt == null` |
| `pets/{id}` update: set/clear `pendingInviteCode` | Deny | Deny | Deny | Allow | Set: `memberUids.size() == 1`, new code matches regex, `getAfter(invites/{code})` exists with `createdBy == uid`, `petId == petId`, `status == 'active'`, and pet otherwise unchanged. Clear: `pendingInviteCode == null`, `memberUids.size() == 1` |
| `pets/{id}` update: join (self) | Deny | Allow if valid invite | Deny | Deny | Current `memberUids.size() == 1`, uid not in it, new `memberUids == [ownerId, uid]`, `pendingInviteCode == null`, invite at old `pendingInviteCode` via `getAfter`: `petId == petId`, `status == 'used'`, `usedBy == uid`, `expiresAt > request.time`; owner/other fields unchanged |
| `pets/{id}` delete | Deny | Deny | Deny | Deny | Hard delete never allowed |
| `pets/{id}/members/{uid}` get/list | Deny | Deny | Yes (active pet) | Yes (active pet) | Parent membership check |
| `members/{uid}` create: owner | Deny | Deny | Deny | self only | Same batch as pet create: `getAfter(pet).memberUids == [uid]`, role `owner`, `inviteCode == null`, `uid == request.auth.uid` |
| `members/{uid}` create: co-parent | Deny | Deny | Deny | Deny | Only for self as joiner: `uid == request.auth.uid`, role `member`, `inviteCode` non-null matches regex, `getAfter(pet).memberUids == [pet.ownerId, uid]`, `getAfter(pet).pendingInviteCode == null`, and via `get(pet)` old `pendingInviteCode` → `getAfter(invites/{oldCode}).usedBy == uid` |
| `members/{uid}` update | Deny | Deny | Deny | Deny | Names are captured at join (FAIL-9) |
| `members/{uid}` delete | Deny | Deny | Deny | Allow | Owner removing the non-owner member: `member.role == 'member'`, `getAfter(pet).memberUids == [pet.ownerId]` |
| record subcollections (`preventive`, `visits`, `labs`, `weights`) get/list | Deny | Deny | Yes (active pet) | Yes (active pet) | `isMemberActive(pet)` |
| record create | Deny | Deny | Allow | Allow | Active member, audit fields present and equal uid/`request.time`, enum + length + date-format + medicines cap checks, `createdBy == uid` |
| record update | Deny | Deny | Allow | Allow | Active member, `createdBy`/`createdAt`/`kind`/`type`/`date` (for weights, for visits) unchanged; audit fields updated by requester at `request.time`; same shape checks |
| record delete | Deny | Deny | Allow | Allow | Active member |
| `invites/{code}` get | Deny | Allow signed-in (exact doc ID) | Allow | Allow | `request.auth != null`; knowing 10-char code is the capability |
| `invites` list | Deny | Deny | Deny | Deny | `allow list: if false` |
| `invites/{code}` create | Deny | Deny | Deny | Allow | Code matches regex; `createdBy == uid`; `ownerName` non-empty; `status == 'active'`; `usedBy == null`; `usedAt == null`; `expiresAt > createdAt` and `expiresAt <= request.time + 24h + 5min` slack; `get(pet).ownerId == uid`; `get(pet).memberUids.size() == 1`; `get(pet).deletedAt == null`; `getAfter(pet).pendingInviteCode == code` |
| `invites/{code}` update | Deny | Only the join transition for self | Deny | Deny | `resource.data.status == 'active'`, `resource.data.expiresAt > request.time`, `request.auth.uid != resource.data.createdBy`, `request.resource.data.status == 'used'`, `usedBy == request.auth.uid`, `usedAt == request.time`, `petId/petName/createdBy/ownerName/createdAt/expiresAt` unchanged, and `getAfter(pet)`: `memberUids == [resource.data.createdBy, uid]`, `pendingInviteCode == null`, `deletedAt == null` |
| `invites/{code}` delete | Deny | Deny | Deny | Allow | `resource.data.createdBy == uid` and `getAfter(pet).pendingInviteCode != code` (i.e. cleared in same batch) |
| everything else | Deny | Deny | Deny | Deny | Catch-all `/{document=**}` deny |

### 8.3 Join Transaction Flow (client, online only)

`redeemInvite(code, uid, displayName, email)` in `src/features/owners/`:

1. Normalize code (uppercase, strip non-alphabet), refuse if offline.
2. `runTransaction`:
   - `get(invites/{code})` → missing: `code_not_found`; `status == 'used'`: `code_used`; `expiresAt <= now`: `code_expired`; `createdBy == uid`: `already_member` (own dog).
   - `get(pets/{petId})` → missing or `deletedAt != null`: `code_not_found`; uid in `memberUids`: `already_member`; `memberUids.size() >= 2`: `limit_reached`; `pendingInviteCode != code`: `code_revoked`.
   - Build writes: update pet `{memberUids: [ownerId, uid], pendingInviteCode: null, updatedAt, updatedBy, updatedByName}`; set member `{uid, role: 'member', displayName, email, joinedAt, inviteCode: code}`; update invite `{status: 'used', usedBy: uid, usedAt}`.
3. Map transaction failures (`permission-denied`, `aborted`) to the same messages; retry once on `aborted`.
4. Return pet name for toast `You joined {name}`.

Because Firestore transactions require server round-trips, this works only online. Rules are the authority; the reads above are for friendly messages.

### 8.4 Permission-Denied Handler

A listener or pending write failing with `permission-denied` on a pet or its records triggers OP-14: set one-time sign-in banner "You no longer have access to these records.", cancel reminders, sign out, `terminate` + `clearPersistence`. Do not show this banner for a single record write failing validation (map those as save errors instead).

---

## 9. Migrations

- **v1:** no historical data, no migration scripts. `firebase/firestore.rules` and `firestore.indexes.json` are deployed from scratch.
- **Policy:** schema changes are additive; readers tolerate missing optional fields (`?? null` / `?? []`); enums are only extended, never renamed. A rename needs a client release that reads both names before writers switch.
- **Emulator seed:** `firebase/seed.ts` recreates test data at any time; no production seed.

---

## 10. Seed and Test Data

### 10.1 Reference Data (required in every environment)

None stored. Enums and defaults live in code (`src/lib/constants.ts`) and are listed in §6.

### 10.2 Development Data (emulator only; refuses to run unless `FIRESTORE_EMULATOR_HOST` set)

Two accounts and four dogs matching mock copy:

| Account | Email | Display name | Pets |
|---|---|---|---|
| A (owner) | `owner@colicare.test` | Chris | Papu (charcoal), Puma (berry) — owner of both; shared Papu with B |
| B (co-parent) | `coparent@colicare.test` | Sam | Luca (sky) owned by B; shared Puma owned by A (optional second shared dog for deck testing) |

Seeded records for Papu: vaccines (Rabies done 2026-06-01, next 2027-06-01; DHPPi done 2025-12-20, next 2026-12-20 — overdue/due soon cases), deworming (next 2026-09-10), tick & flea (next 2027-01-05), one groom (2026-11-02, next 2027-01-15), one emergency ("Ate something, mouth went bubbly", doctor, medicine with response), one hospital visit, two labs, six weights. Puma: minimal (no records) to test empty sections. Times relative to `Date.now()`; test data is not stable across days, tests compute expected dates with the same `addMonths` helper.

### 10.3 Test Data (rules tests, project `demo-colicare-rules`, port 8085)

Fixed IDs: `pet-papu`, `pet-puma`, `invite-ABCD2345KJ` (test-only fixed code; generator tests are separate), uids `owner-uid`, `co-uid`, `outsider-uid`. Each rules test creates its own state via helpers (`seedPet`, `seedInvite`, `seedMember`) inside `testEnv.withSecurityRulesDisabled`. No production data or real project is touched.

### 10.4 Rules

- Rules tests never hit the real project (project ID prefix `demo-` forces emulator-only).
- Seed script hard-fails if `FIRESTORE_EMULATOR_HOST` is unset.
- No real emails or health data in fixtures.

---

## 11. Critical Queries and Performance

| ID | Query | Path | Frequency | Cost / notes |
|---|---|---|---|---|
| Q-1 | My active dogs | `pets.where('memberUids','array-contains',uid).where('deletedAt','==',null)` listener | 1 per signed-in session (root provider) | 1 read per pet on change; needs IDX-1 |
| Q-2 | Pet members | `pets/{id}/members` listener | per pet while shared | 1–2 reads per change |
| Q-3 | Records | 4 collection listeners per pet (`preventive`, `visits`, `labs`, `weights`) | while any records screen/Home is mounted | Initial reads = number of record docs per pet; subsequent changes 1 each |
| Q-4 | Invite lookup during join | `get(invites/{code})` inside transaction | on join only | 1 read + 2–3 in rules; negligible |
| Q-5 | Invite status on Share sheet | `get(pets/{id})` already loaded + doc get `invites/{pendingInviteCode}` if non-null | on sheet open | 1 read |

- **Listener lifecycle:** the data provider owns one root pets query; per-pet record listeners are attached in one `subscribePetRecords(petId)` effect shared by Home, Records, and the pet records page (context cache keyed by petId), detached when the user signs out or no screen needs them. v1 keeps them attached for all active pets while signed in (≤ 10 pets × 5 listeners = 50), which keeps Home tiles instant and is far below Spark quota.
- **Client aggregation:** latest weight, Coming up, tiles, and timeline are computed in JS with memoized selectors (`src/features/records/selectors.ts`), unit-tested without Firestore.
- **Write cost:** each save = 1–3 doc writes; join = 3 writes + rule reads; invite create = 2 writes.
- **Sorting:** dates are `YYYY-MM-DD`; string sort equals chronological sort. Ties broken by `createdAt` millis then doc ID.

---

## 12. Data Lifecycle

| Event | Effect |
|---|---|
| Account creation | `users/{uid}` created on first sign-in (profile ensure with retry like Syncore) |
| Pet creation | Pet doc + owner member doc in one batch |
| Record add/edit/delete | Immediate local cache update + queued server write; survives restart offline |
| Invite create | Invite doc + pet.pendingInviteCode in one batch; requires server receipt to be usable (online check in client) |
| Invite use | Invite `status: 'used'`, `usedBy`, `usedAt`; pet `memberUids` grows to 2, `pendingInviteCode` null |
| Invite expiry | No server job; `expiresAt` in the past makes rules deny join; owner creating a new invite revokes/replaces the old doc in the same batch (delete old if still active, or leave used docs) |
| Invite revoke | Delete invite doc + clear pet.pendingInviteCode |
| Remove co-parent | Delete member doc + reset `memberUids` to `[ownerId]`; old invite remains `used` or deleted; owner can create a new invite |
| Soft delete dog | `deletedAt = request.time`; hidden from all reads (including subcollections) by rules; data physically remains |
| Sign out | Cancel reminders, terminate + `clearPersistence` after pending writes flush (or explicit override) |
| Account deletion / purge | Out of scope (A17); no cascade; documented limitation |

---

## 13. Traceability Matrix

| Requirement | Stories | Schema elements | Rules / ops |
|---|---|---|---|
| FR-1, FR-2, FR-3 | US-1..3 | `users/{uid}` | TBL-1; Auth rules |
| FR-4 | US-4 | — | OP-13 (client) |
| FR-5, FR-24 | US-5 | TBL-2 (`photoDataUrl`, basics), TBL-3 | C-11; OP-3, OP-4 |
| FR-6 | US-6 | TBL-2 `deletedAt` | C-6; OP-5 |
| FR-7 | US-7 | TBL-2, TBL-7 | Q-1, Q-3 |
| FR-8, FR-9, FR-10 | US-8..10 | TBL-4 | U-3; OP-6 |
| FR-11, FR-12 | US-11..13 | TBL-5, medicine map | C-8, C-10 |
| FR-13 | US-14 | TBL-6 | OP-6 |
| FR-14 | US-15 | TBL-7 | C-13 |
| FR-15, FR-16 | US-16, US-21 | All record tables | Q-3 selectors |
| FR-17 | US-20 | All record tables | Client merge |
| FR-18 | US-17 | TBL-2 `pendingInviteCode`, TBL-8 | C-2, C-3; OP-8, OP-9 |
| FR-19, FR-20 | US-18, US-19 | TBL-2 `memberUids`, TBL-3, TBL-8 | C-1, C-4; OP-10, OP-11 |
| FR-21, FR-22 | US-22, US-23 | TBL-1 preferences, TBL-4/5 dates | Client reminders |
| FR-23, FR-25 | US-4, US-19 | — | OP-14, offline banner |
| NFR-2, NFR-7 | all | All | Rules tests |

---

## 14. Changes to TRD

| Date | Section | Change | Reason |
|---|---|---|---|
| 2026-12-23 | TRD 3.1 | Added `pets.pendingInviteCode` | Lets rules verify invite usage on self-join without a query |
| 2026-12-23 | TRD 3.1 | Current weight derived from `weights`; not stored on pet | Single source of truth |
| 2026-12-23 | TRD 3.1 | Weight doc ID = `date` | Structural one-per-date, natural ordering |
| 2026-12-23 | TRD 3.1 | Visits in one `visits` collection with `kind` (not three collections) | One listener per pet instead of three, shared timeline rows |
| 2026-12-23 | TRD 3.4 | OP-8/OP-9/OP-10/OP-11 include pet `pendingInviteCode` in the batch/transaction | Rules require it |

---

## 15. Validation Checklist

- [x] Every entity has a table definition with field types, required flags, and limits.
- [x] Every relationship has a foreign key and cardinality.
- [x] Every enum is listed once and referenced.
- [x] Indexes cover every non-trivial query; IDX-1 has a stated reason.
- [x] Access control matrix covers signed-out, non-member, member, owner for every path.
- [x] Rules cannot be bypassed by client field writes (immutable-field diffs listed per path).
- [x] Lifecycle covers create, edit, delete, soft delete, invite expiry/revoke/use, sign-out.
- [x] Traceability maps every FR to schema/rules/ops.
- [ ] Rules code written and passing emulator tests (Phase 2 gate; not yet built).

---

# DOC 5: IMPLEMENTATION PLAN

## 1. Plan Overview

### 1.1 Build Strategy

Build in vertical slices from the bottom up: foundation and config first, then backend rules with their emulator tests, then auth, then the data layer, then UI. Each phase ends with its gate commands passing before the next phase starts. Backend rules are written and tested before sharing UI depends on them. The app must build and run on an Android dev build at the end of Phase 1, before any feature work, because React Native Firebase changes the build type (ADR-1, A2).

Rules for the builder:

- Do not start a phase while the previous phase's gate fails.
- Update this file (or the Progress Tracker in §4) as tasks complete.
- If behaviour differs from this blueprint, update `BLUEPRINT.md` first, then code.
- No dependency outside TRD §2.7 without a stated reason in the phase log.
- Every phase leaves `npm run lint`, `npm run typecheck`, `npm test` green.

### 1.2 Phase Summary

| Phase | Name | Goal | Gate | Milestone (TRD §6) |
|---|---|---|---|---|
| 1 | Foundation | Expo dev build with RNFirebase, theme, config, test tooling | App runs on Android dev build; lint/typecheck/test pass | M1 |
| 2 | Backend | Firebase project, rules, indexes, emulator tests, Worker | Rules suite passes; Worker `/health` green | M2 |
| 3 | Authentication | Sign-in from `pet care.html` look, register, reset, Google, session, sign-out guard | Auth unit/screen tests pass; real email login works on dev build | M3 |
| 4 | Data layer | Paths, validators, dates, units, mutations, invite logic, selectors | Unit tests pass; rules tests still pass | M4 |
| 5 | Shell and Home | Tokens, components, tab bar, dog deck, Coming up, tiles, latest weights | Home screen tests pass; device check | M5 |
| 6 | Records | Medical records page and all record forms | Record flow tests pass on device | M6 |
| 7 | Sharing | Invite sheet, share sheet, join, remove, permission-denied | Two-account flow passes | M7 |
| 8 | Finish | Records timeline, Settings, reminders, offline/polish/a11y | Full gates + manual offline script pass | M8 |
| 9 | Deployment | Rules + Worker deploy, release build, final manual test | GL-2 script passes on two accounts | M8 (release) |

### 1.3 Assumptions and Open Questions

All assumptions in G.2. Known environment dependencies: Android dev build (Windows) for development; iOS needs macOS or EAS (A18). Google sign-in is optional at first (email works without it). No open product questions.

---

## 2. How to Use the Prompts

### 2.1 Master Prompt Template (for tasks not covered below)

```
Read BLUEPRINT.md sections <X>.
Implement <task> in phase <N>.
Constraints: follow G.2 assumptions, TRD §2.6 conventions, and Doc 3 tokens/copy exactly.
Do not add dependencies outside TRD §2.7.
Add tests for every new non-trivial function (unit; screen; rules where rules change).
Run: npm run lint, npm run typecheck, npm test; fix until green.
Report: files changed, tests added, gate output, and anything skipped.
```

---

## 3. Phases

Each phase lists tasks (checkboxes), a suggested prompt, and the gate. Detailed file layout is in TRD §2.5.

### PHASE 1: Foundation

**Goal:** a running Expo dev build with native Firebase modules, tokens, config checks, and test tooling.

Tasks:

- [x] `npx create-expo-app` (blank TypeScript template with Expo Router) at `c:\Projects\coli`; pin Expo SDK 58, React Native 0.88, React 19 as in Syncore `package.json`.
- [x] Install runtime deps: `@react-native-firebase/app`, `/auth`, `/firestore`; `expo-notifications`, `expo-image-picker`, `expo-image-manipulator`, `expo-image`, `expo-crypto`, `expo-clipboard`, `expo-font`, `@expo-google-fonts/nunito`, `react-native-svg`, `@react-native-community/datetimepicker`, `@react-native-google-signin/google-signin`, `@expo/vector-icons`. Dev deps: `jest-expo`, `@testing-library/react-native`, `@types/jest`, ESLint, Prettier.
- [x] `app.config.ts`: name Colicare, slug `colicare`, scheme `colicare`, android package `com.colicare.app`, iOS bundle id `com.colicare.app`, portrait only, light UI; Google plugin only when `google-services.json` exists (otherwise build fails: documented in README).
- [x] `.gitignore`: `.env`, `google-services.json`, `GoogleService-Info.plist`, `worker/.dev.vars`, build dirs. `git init`.
- [x] `src/lib/config.ts`: read `EXPO_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID`, optional `_GOOGLE_WEB_CLIENT_ID`, `_WORKER_URL`; throw naming first missing variable. `.env.example` lists all.
- [x] `src/lib/firebase.ts`: the only file that touches RNFirebase; exports `auth`, `db`; dev-only emulator switch.
- [x] `src/lib/errors.ts` + tests: port Syncore error mapping (`auth/invalid-credential`, `auth/email-already-in-use`, `auth/weak-password`, `auth/network-request-failed`, `permission-denied`, etc.) to `AppError`.
- [x] `src/lib/dates.ts` + `src/lib/units.ts` + tests: `todayDateOnly`, `isValidDateOnly`, `addMonths` (end-of-month clamp), `formatDate`, `ageLabel`, `kgToLb`, `formatWeight`, `lbToKg`, `roundKg`.
- [x] `src/theme/tokens.ts`, `typography.ts`, `contrast.ts` + test: exact hexes from Doc 3 Part B §2.1, coat gradients §2.3, WCAG contrast helper asserting body/coat pairs ≥ 4.5:1.
- [x] Font loading in root layout (Nunito 500/700/900) with fallback to system font if load fails or takes over 3 s (login must not block).
- [x] `npm scripts`: `lint`, `typecheck`, `test`, `test:rules` (stub fails with "write in Phase 2" until then? better: add in Phase 2), `format`.
- [x] `README.md` skeleton: prerequisites (Node 22, JDK 21, Android Studio), setup, dev build command, known problems.
- [ ] Smoke test: `npx expo prebuild` then `npx expo run:android` with a minimal placeholder screen using Nunito + tokens and a config check.

**Gate:** `npm run lint`, `npm run typecheck`, `npm test` pass; dev build opens to placeholder screen on Android device/emulator; config error names missing variable when `.env` is absent.

---

### PHASE 2: Backend

**Goal:** Firebase project, security rules, indexes, their emulator tests, and the Worker copied/adapted from Syncore.

Tasks:

- [x] Create Firebase project `colicare` (Spark), enable Email/Password and Google providers, create Firestore in production mode.
- [x] Emulator config `firebase.json`: firestore rules `firebase/firestore.rules`, indexes `firebase/firestore.indexes.json`, emulator port 8085, UI 4000; `firebase/seed.ts` refuses unless `FIRESTORE_EMULATOR_HOST` is set.
- [x] `firebase/firestore.rules`: implement Doc 4 §8 exactly with helpers, default-deny, enum/length/date-format checks, partial-write diffs, `getAfter` invite chain. Include `pendingInviteCode` rules and join transition.
- [x] `firebase/firestore.indexes.json`: IDX-1 (`pets`: `memberUids` CONTAINS + `deletedAt` ASC).
- [x] Rules test harness: `@firebase/rules-unit-testing` with project `demo-colicare-rules`; helpers `seedPet`, `seedInvite`, `seedMember`, `seedRecord`.
- [x] Rules tests TEST-8, TEST-9, TEST-10 and every rule branch in Doc 4 §8.2: member/outsider reads and writes; owner-only invite create/revoke, member removal, soft delete, hard delete denied; join transaction valid & 3rd member denied; expired/used/revoked/own code denied; `invites` list denied; `users` other denied; records CRUD with audit fields; photo over cap denied; after soft delete everything denied.
- [x] `worker/`: copy Syncore `googleAuth.ts` routes (`/v1/auth/google/start`, `/oauth/google-auth/callback`, `/v1/auth/google/status`) and `/health`, replace branding with Colicare, scheme `colicare://`, KV binding `COLIKARE_KV`; `wrangler.toml`, `.dev.vars.example`; port Worker unit tests (TEST-14).
- [x] `npm run test:rules` script wired to emulator (`firebase emulators:exec --only firestore "jest --config jest.rules.config.js"`).
- [x] `firebase login`, deploy rules/indexes to the real project at the end of the phase (or after tests pass).

**Gate:** `npm run test:rules` passes all rules tests; `worker` `npm test` and `npx tsc --noEmit` pass; Worker `/health` returns ok locally with `wrangler dev`; rules/indexes deployed.

---

### PHASE 3: Authentication

**Goal:** auth screens matching the approved cream look, all auth flows, session persistence, sign-out guard.

Postponed by the user on 2026-12-26: password reset (`resetPassword`, `forgot-password.tsx`). It stays unchecked below. Login-to-home routing was postponed too, then built in Phase 5. The native Google picker was postponed too, then built the same day at the user's request.

Tasks:

- [ ] `src/features/auth/validation.ts`: port Syncore rules (email regex, password 8–128, name 1–80, confirm match, code normalization helper) + tests.
- [ ] `src/features/auth/AuthProvider.tsx`: RNFirebase `onAuthStateChanged`; `signInEmail`, `register`, `resetPassword`, `signInGoogle`, `signOut` with OP-13; `ensureProfile` (`users/{uid}` create/update with 300/700 ms retry); exposes `{user, profile, initializing, error}`.
- [x] `src/features/auth/googleBridge.ts`: Worker start/status polling (1.5 s backing off to 12 s, 120 s cap), cancel, offline/not-configured mapping, `Linking.openURL`; tests with mocked `fetch` (TEST-14 app side).
- [x] `src/features/auth/nativeGoogle.ts`: Android picker via `@react-native-google-signin/google-signin` when `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is set; maps DEVELOPER_ERROR to not-configured; otherwise bridge.
- [ ] `src/components/LoginScene.tsx` + SVG dog holding the Colicare health-record card from `pet care.html`: cream glow background, dog art (recolored from Syncore `LoginDog` or HTML), panel overlap, chart rows, title "When's my next shot?", subtitle, Google pill, "Use email instead" toggle, email/password fields, Forgot password link, "New here? Create an account". Pet interactions (heart burst, 3 speech lines, reduced-motion off). `<title>` irrelevant on native: app name shows as Colicare.
- [ ] `src/app/(auth)/sign-in.tsx`, `register.tsx`, `forgot-password.tsx`: flows per SCR-01..03; inline errors; banner mapping; busy states with Cancel for Google; neutral reset panel; offline messages.
- [ ] `src/app/_layout.tsx`: providers (Auth, Theme, SafeArea) + auth gate routing signed-in → `(app)/home`, signed-out → `(auth)/sign-in`; boot splash SCR-04 with retry/sign-out on profile failure.
- [ ] Sign-out guard helper `waitForPendingWritesWithTimeout(db, 3000)` + state `pendingWrites` polled via `onSnapshotsInSync` / pending write events; confirm dialog copy per Doc 3 §11; cleanup: cancel reminders, `signOut`, `terminate` + `clearPersistence`.
- [ ] Screen tests: SCR-01 (validation, email toggle, Google pending/cancel/not configured, offline), SCR-02, SCR-03; AuthProvider unit tests with mocked RNFirebase.

**Gate:** auth tests pass; on dev build, register → sign in → force-close → reopen keeps session; password reset email sends; Google flow either works (with credentials) or shows "Google sign-in isn't set up yet" and opens email form.

---

### PHASE 4: Data Layer

**Goal:** all Firestore reads/writes and pure logic, fully tested without UI.

Built on 2026-12-26 with these differences from the task text:

- Joining checks the invite only. The rules hide a dog from non-members, so the pet read in Doc 4 §8.3 is not possible. A revoked code or a full dog shows "That code doesn't work. Ask for a new one."
- The rules refuse a changed `date` on a saved visit, so `updateVisit` refuses it too.
- Due status has four values: `overdue`, `today`, `soon` (within 30 days), and `ok`.
- `createInvite` uses a transaction instead of a batch, so a code is never shown before the server has it.
- `DataProvider` is used by the `(app)` layout since Phase 5.

Tasks:

- [x] `src/lib/paths.ts`: typed path builders for all Doc 4 paths; `src/lib/constants.ts`: enums, defaults, caps.
- [x] `src/features/pets/`: `petSchema` validators (name 1–40, lengths per TBL-2, birth date ≤ today, sex/coat enums), `photo.ts` (pick → manipulate 512 px / 0.6 → data URL; retry 384 px / 0.5; cap 600,000; tests TEST-12), `createPet` (batch, OP-3), `updatePet` (partial changed fields only), `softDeletePet` (OP-5), `watchMyPets` (Q-1).
- [x] `src/features/records/`: validators per TBL-4..7; `preventive.ts` (add/edit/delete, Mark done → new record, latest per type selector U-3, due status `overdue|today|soon|upcoming|ok`); `visits.ts` (hospital/emergency/grooming validation, medicines ≤ 10, medicine add/remove helpers, last groom); `labs.ts`; `weights.ts` (doc ID = date, kg conversion, same-date replace confirm); `selectors.ts` (coming up, tiles latest, merged timeline, sparkline series last 12/7).
- [x] `src/features/reminders/planner.ts`: pure function mapping due dates to notification plans (skip past dates, 09:00 local, deterministic ids `due_<petId>_<type>` / `due_<petId>_vaccine_<name>` / `due_<petId>_groom`), unit-tested (TEST-13 logic part).
- [x] `src/features/owners/`: `inviteCode.ts` (generate 10 chars via `expo-crypto` with rejection sampling, normalize input, validate format; tests TEST-7), `invites.ts` (`createInvite` batch + collision retry, `revokeInvite`, `watchInvite` by pendingInviteCode), `members.ts` (`removeMember` batch OP-11), `redeemInvite` transaction OP-10 with error codes per SCR-17.
- [x] `src/features/records/recorderContext.tsx` (or `DataProvider`): root pets listener + per-pet record/member listeners with cached snapshots, `pendingWrites`, `permissionDenied` event.
- [x] Unit tests for every validator/selector/helper; unit tests for mutation functions with an injected fake Firestore (or emulator integration tests) covering TEST-1, TEST-2, TEST-3, TEST-4, TEST-5, TEST-6, TEST-11 partial.

**Gate:** `npm test` covers all pure logic and passes; rules tests still pass; no raw hex or string Firestore paths outside allowed modules.

---

### PHASE 5: Shell and Home

**Goal:** design system components, tab bar, and the full Home screen.

Built on 2026-12-26 with these differences from the task text:

- Only the components these screens use were built. The date and time fields, `Switch`, `Toast`, and `WeightChart` wait for the phase that needs them, so those two tasks stay unchecked.
- The Add dog form (SCR-09) moved up from Phase 6, so Home can be tested with a real dog. Birth date is typed as `YYYY-MM-DD` until the date field exists. Editing a dog stays in Phase 6.
- The tabs are in `(app)/(tabs)/`, so the Add dog form can cover the tab bar. The Add sheet is `src/components/AddSheet.tsx`, not a route.
- Cards, due rows, tiles, and the weight trend open the Records tab, which shows "Coming soon". Join with code, Mark done, and the record forms show "Coming soon".
- Lost access (OP-14) was built here instead of in Phase 7.
- The deck wraps around from the last dog to the first.

Tasks:

- [ ] Components in `src/components/`: `PillButton` (primary/outline/link/ghost/destructive, 5 px shadow), `TextField`/`PasswordField` (56 px round, error state, focus ring), `SectionCard`, `Chip` + `StatusPill`, `SegmentedControl`, `BottomSheet` (handle, overlay, pinned footer, KeyboardAvoiding), `Toast`, `OfflineBanner`, `Skeleton`, `EmptyState`, `Switch`, `DateField`/`TimeField`, `PhotoPickerAvatar` — each with accessibility props and token-only colors.
- [x] `src/app/(app)/_layout.tsx`: pill tab bar (Home, Dogs, +, Records, Settings; active dark pill; center + 48 px circle opens Add sheet); bottom inset handling; hidden on stacked records/form routes.
- [x] `src/components/DogCard.tsx`: front card per Doc 3 §2.3 (Colicare brand, photo/monogram, name, identity line, info strip Breed/Born/Weight, scrim, coat gradients) + compact list variant.
- [x] `src/components/HomeDeck.tsx`: stacked deck with top card + next two peeks, horizontal swipe with spring, tap front → records, tap peek brings forward, page dots + accessible "Next dog" button, empty state.
- [x] `src/app/(app)/home.tsx` (SCR-05): greeting by time of day with first name, no avatar; deck; Coming up with up to 4 rows (overdue first; overdue rows expose "Mark done" chip) + "See all"; 2×2 tiles (Hospital visits, Emergency, Lab results, Grooming) from selectors; Weight trend card with sparkline per dog (SVG); loading skeleton; offline banner; no-dogs empty state with Add dog / Join with code.
- [x] `src/components/Sparkline.tsx` (64×24, removed again in Phase 6) and `src/components/WeightChart.tsx` (SVG line, gridlines, min/max and date labels, text summary for accessibility). `WeightChart` was built in Phase 6.
- [x] `src/app/(app)/dogs.tsx` (SCR-06): list of dogs (card compact), Add dog, Join with code, shared indicator "1 of 2"; empty state.
- [x] `src/app/(app)/add.tsx` (SCR-07): Add sheet actions (Add dog, Join with code, Preventive care, Hospital visit, Emergency, Grooming, Lab result, Weight) with dog chooser when >1 dog; offline hint for Join.
- [x] Screen tests: Home (loading, empty, with dogs, Coming up order, overdue Mark done, tiles, sparkline), Dogs, deck navigation.

**Gate:** Home/Deck/Dogs/Add tests pass; Android dev build shows approved card look at 360 and 390 widths (screenshot check); tab bar works; no console errors offline.

---

### PHASE 6: Records

**Goal:** per-dog medical records page with all sections and all record forms.

Built in four steps, each confirmed on the phone before the next: 1 Dog page, 2 Preventive care, 3 Visits, 4 Lab results and Weight. Step 1 was confirmed by the user on a Redmi Note 11 on 2026-12-26 (all 5 checks). Steps 2, 3, and 4, the Home checklist cards, and the notification permission were confirmed by the user on the same phone on 2026-12-26 (all checks). The unit picker and the in-app "Replace the weight?" dialog were added after that and confirmed on the same phone on 2026-12-26 (checks 1 to 4). Step 5, Connect everything, was confirmed by the user on the same phone (all 5 final checks). The plain Weight trend rows and several breeds per dog were confirmed on the same phone on 2026-12-26, which completes this phase. Tasks below that are still unticked differ from what was built, as listed here. Toasts and "Edited by" were not built, and are part of the Phase 8 plan. Differences from the task text:

- Edit and Delete are links on the Dog page instead of an overflow menu. Share arrives in Phase 7.
- Each vaccine name has its own last done, next due, Mark done, and history, because vaccines are tracked by name.
- Edit and Delete for a preventive record are on its history row. The form itself has no Delete.
- Next due follows the done date and interval until a date is picked by hand. A saved date that differs from the calculated one counts as picked by hand.
- Home shows Coming up as checklist cards, added on 2026-12-26 at the user's request (US-8, SCR-05 E3). The checkbox opens the Mark done form and is never shown as checked; saving moves the card to its next date. For grooming it opens the Add groom form, because the next date is chosen by hand.
- Local reminders were moved up from Phase 8 at the user's request. The Settings switch and the permission note stay in Phase 8.
- The three visit kinds share one form and one section component. Each section shows the newest visit in short, and all visits under Show history, where Edit and Delete are.
- The date of a saved visit is shown but locked, because the rules refuse a change. An edit sends only the changed fields. The medicines count as one field.
- Medicines open one at a time and are saved with the visit, so there is no separate Save medicine button.
- The clinic field is labeled "Hospital or clinic" for hospital visits too, and the "What happened" example is shown below the field.
- Lab results and weight share one section component and one form frame. Edit and Delete are on the history rows, as with visits. An edit sends only the changed fields.
- The date of a lab result can be edited. The date of a weight is locked, because it is the record's ID.
- "Replace the weight?" shows the date and the saved weight in its message, and replaces the note as well. It is an in-app dialog, not Android's alert.
- The weight chart spaces its entries by date and marks each with a dot, the latest one larger. The change next to the latest weight is counted from the numbers on screen.
- The Home tiles, the Weight trend rows, and the Coming up cards open the Dog page at the matching section, at the user's request, instead of the filtered Records tab (US-21, SCR-05 E5 and E6). An empty tile asks "Which dog?" when there is more than one dog. "See all" opens the Records tab, which was built in Phase 8 Step 1.
- The sparkline on Home was removed on 2026-12-26 at the user's request. A Weight trend row shows only the name and the latest weight.
- A dog can have several breeds, added on 2026-12-26 at the user's request. They share the `breed` text, so the rules did not change.
- Toasts and "Edited by" were added in Phase 8 Step 3.

Tasks:

- [ ] `src/app/(app)/pets/[petId]/records.tsx` (SCR-08): top bar (Back, overflow: Edit basics, Share, Delete dog for owner); header card (photo, name, breed · sex · age, latest weight, Shared with summary); unavailable state when pet missing/deleted/forbidden.
- [x] Basics section: all TBL-2 fields, "Add details" for empties, Edit basics → SCR-09.
- [x] Preventive section: 3 type rows (last done, next due + status pill, history expand, Mark done + Add); history rows with edit/delete confirm.
- [x] Grooming section: last groom, next groom, history, Add groom.
- [x] Emergency section: red-cross header, history entries (date/time, what happened, doctor/hospital, symptoms, treatment, outcome, follow-up, medicines with name/dose/route/frequency/days/response), Add emergency.
- [x] Hospital visits section: history, Add hospital visit.
- [x] Lab results section: history (date, test, value+unit, range, note), Add lab.
- [x] Weight section: chart last 12, latest + change, history, Add weight.
- [x] Forms (full-screen or bottom sheet per Doc 3): `src/features/pets/PetForm.tsx` (SCR-09), `PreventiveForm.tsx` (SCR-10, add/edit/mark-done modes), `VisitForm.tsx` (SCR-11, kind hospital/emergency/grooming; medicine editor CMP-10), `LabForm.tsx` (SCR-12), `WeightForm.tsx` (SCR-13, unit-aware, same-date confirm).
- [ ] Shared form behavior: inline validation on blur/save, error banner on rule/network failure, Save disabled while pending, Delete with confirm, partial-field updates on edit, `updatedBy`/`updatedByName` set, toasts "Saved"/"Deleted".
- [ ] Detail views/expand rows hide empty optional fields; records show "Edited by <name>" + relative/date time.
- [ ] Screen tests for each form's validation and success path (TEST-4, TEST-5, TEST-6 UI level) and records page sections/empty states.

**Gate:** form/records tests pass; on dev build: create, edit, delete every record type, Mark done updates Coming up immediately, weight chart renders, offline save works (airplane mode) and syncs on reconnect.

---

### PHASE 7: Sharing

**Goal:** invite, share sheet, join, remove co-parent, permission-denied handling working end to end.

Tasks:

Built on 2026-12-26. The user confirmed all 5 steps of the two-account test on a Redmi Note 11 on the same day. A third account being refused was not part of that test and is covered by tests only. Differences from the task text:

- The Share sheet opens from the "1 of 2 furparents" line on the Dog page. There is no overflow menu.
- Delete dog stays on the Dog page only.
- The Share sheet uses no toasts. "Code copied." and the other results show inside the sheet, and "You joined Papu." shows on Home until another screen is opened.
- The invite message gives the time that is left, so a code sent later does not promise 24 h.
- Revoke and Remove are queued while offline, and are confirmed only after the server agrees. Create and New code are disabled while offline and until the dog's last change is on the server.
- The Join field shows the code as typed and has no length limit. Capitals, spaces, and dashes are handled when Join is tapped, because rewriting the text while typing repeats letters on some Android keyboards.
- A revoked code shows the same message as an unknown one. A third furparent normally sees "That code was already used.", because joining uses up the only code.

- [x] `src/features/owners/ShareSheet.tsx` (SCR-16): member rows (You · Creator; co-parent name · Co-parent); "1 of 2"/"2 of 2 furparents"; invite states (none / creating / active code box CMP-13 / error / offline disabled); "Send invite code" via RN `Share.share({ message: 'Join <dog> on Colicare. Invite code: <CODE>. Expires in 24 h.' })`; "Copy code" via `Clipboard.setStringAsync` from `expo-clipboard` + toast "Code copied"; owner-only "New code" (revokes old active then creates), "Revoke", per co-parent "Remove <name>" confirm; owner-only "Delete <dog>" confirm naming dog and loss.
- [x] `src/app/(app)/join.tsx` (SCR-17): code input auto-uppercase, strip spaces/dashes, max 10, error copy per code (invalid/not found/expired/used/revoked/own/already/cap/offline); busy state; offline hint; success toast and route to Home.
- [x] Wire ShareSheet from Records header ("Shared with") and overflow.
- [x] Reminder/refresh hooks: after invite use or removal, update members listener; owner sheet reflects 2 of 2 with Send disabled.
- [x] Permission-denied handling in DataProvider → OP-14: banner "You no longer have access to these records.", cancel reminders, sign out, terminate + clearPersistence; test.
- [x] Tests: ShareSheet states (unit/screen), redeem errors mapping, join screen, permission-denied handler.

**Gate:** tests pass; two-account manual test on two Android devices/emulator passes: owner creates code, shares via share sheet, co-parent joins, both see/edit same record; owner removes co-parent; co-parent app signs out/clears on next sync; third account is refused with limit message.

---

### PHASE 8: Finish

**Goal:** remaining screens, reminders, offline polish, accessibility, full verification.

Built in four steps, approved by the user on 2026-12-26, each confirmed on the phone before the next: 1 Records tab, 2 Settings, 3 Polish, 4 Final checks. Step 1 was confirmed by the user on a Redmi Note 11 on 2026-12-26. Step 2 was confirmed by the user on a Redmi Note 11 on 2026-12-26 (all 6 checks). Step 3 was confirmed by the user on a Redmi Note 11 on 2026-12-26 (all 5 checks). Step 4 was confirmed by the user on a Redmi Note 11 on 2026-12-26 (A dialogs and calendar 1 to 4, B airplane mode 1 to 4, C unsynced sign-out 1 to 5). Differences from the task text:

- The Records tab is at `src/app/(app)/(tabs)/records.tsx`. Its filters are the wrapping pills shared with the forms (`Choices`), not a row that scrolls sideways.
- A row shows the dog's name, not its photo.
- The Home tiles do not open the filtered Records tab (see Phase 6). "See all" opens it with All.
- Settings is at `src/app/(app)/(tabs)/settings.tsx`. It does not show the number of planned reminders (SCR-15), and Sign out stays in the account card.
- A changed name does not reach the Share sheet of dogs that are already shared, because the rules do not let a member change their own member entry.
- Toasts are used for "Saved" and "Deleted" only. "Code copied" stays inside the Share sheet, and "You joined Papu" stays on Home.
- "Edited by" shows only on records that were changed after they were added, with the date but not the time.
- With text at 130% or larger, the deck on Home shows only the front card, and the invite code stops growing.
- At the user's request, every confirmation and error message uses one Colicare dialog (`showDialog()`), and date and time fields open a Colicare calendar and time picker instead of Android's (CMP-8). They were added in Step 4.

Tasks:

- [x] (Step 1, confirmed on the phone) `src/app/(app)/(tabs)/records.tsx` (SCR-14): filter chips All/Preventive/Hospital/Emergency/Grooming/Labs/Weight; merged timeline from selectors grouped by month; rows show dog, type badge, date, summary; tap → dog records with section anchor; empty per-filter copy.
- [x] (Step 2, confirmed on the phone) `src/app/(app)/(tabs)/settings.tsx` (SCR-15): account card (display name edit inline → update `users/{uid}`; email read-only), units segmented kg|lb writing `users/{uid}.preferredUnit`, reminders toggle + permission status line, About (version 0.1.0, Colicare), Sign out with guard.
- [x] (Built in Phase 6. The Settings toggle and the permission-denied note were built in Step 2 and confirmed on the phone) `src/features/reminders/scheduler.ts`: `expo-notifications` permission request, Android channel, schedule one notification per due item at 09:00 local with deterministic identifier, cancel all on toggle off/sign out; rebuild on app launch, AppState foreground, and data-provider snapshot changes after online sync; Android exact-alarm fallback to inexact; permission-denied note; tests with mocked notifications (TEST-13).
- [x] (Step 3, confirmed on the phone) Photo/card polish, skeleton states, toasts, empty states, motion (deck spring, sheet slide, press scale; reduced motion respected).
- [x] (Step 3, confirmed on the phone) Accessibility pass: labels/hints on icon buttons, live regions for banners, 44×44 targets, text scale 200% check on 360×640, card deck next button, chart summaries, contrast test.
- [x] (Step 4, confirmed on the phone) Offline run script (GL-2) + fixes: cold launch airplane mode; add weight + emergency offline; force-close; reopen offline; reconnect; navigate all tabs offline.
- [x] (Step 4, confirmed on the phone) Sign-out guard verified: pending writes → dialog; cancel; confirm; no pending direct.
- [x] `README.md` full setup (emulator + real project + Worker + Google config + troubleshooting).
- [x] Final full gates and update Progress Tracker.

**Gate:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:rules`, Worker tests all pass; GL-2 manual script passes on two accounts; no secrets in git (`git grep` check); checklist in TRD §4.8 complete.

---

### PHASE 9: Deployment

**Goal:** real services configured, release build, personal use.

Tasks:

- [ ] Deploy Worker to Cloudflare with KV + secrets only if enabling Google sign-in; verify `/health`.
- [ ] Register Android OAuth client (package `com.colicare.app` + debug/release SHA-1) and Web client for the Worker; set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_WORKER_URL`; test both native picker (dev build) and bridge.
- [ ] Deploy rules/indexes to production project; verify from real device.
- [ ] Build Android release variant (`npx expo run:android --variant release`) signed with local keystore; install on the two test phones.
- [ ] Optional later: EAS iOS dev build (A18).
- [ ] Run launch checklist (PRD §5.3) on the installed builds; record results in Progress Tracker.
- [ ] Tag `v0.1.0`.

**Gate:** launch checklist ticked; two-phone manual script passes on installed release build; rules deployed; Worker healthy.

---

## 4. Progress Tracker

| Phase | Status | Gate result | Notes |
|---|---|---|---|
| 1 Foundation | In progress | Checks and `assembleDebug` pass; the app opens on a Redmi Note 11 | Waiting for the user to confirm the smoke test |
| 2 Backend | In progress | Rules tests, Worker tests, and local `/health` pass | Google sign-in through the local Worker not yet tested |
| 3 Authentication | Done | Auth tests pass | Built: Google bridge, login screen, email sign-in, create account, `AuthProvider` with `users/{uid}` profile, sign-out guard. Google and email sign-in, restart persistence, and sign-out confirmed on a device. Sign-in with the native Google picker is verified on a Redmi Note 11 without opening Chrome. Cancelling it and the login screen fitting without scrolling are confirmed too. The auth gate was built in Phase 5. Postponed on 2026-12-26: password reset |
| 4 Data layer | Done | App tests and 34 emulator tests pass; no raw Firestore paths outside `paths.ts` | Used by the Phase 5 screens |
| 5 Shell and Home | Done | 269 app tests, 34 rules tests, typecheck, lint, and format pass | Built, including the Add dog form from Phase 6. The user confirmed adding two dogs, the deck, the Add sheet, the offline banner, and sign-out and sign-in on a Redmi Note 11. Date and time fields, `Switch`, `Toast`, and `WeightChart` move to the phases that need them. Large text not checked on the phone |
| 6 Records | Done | 450 app tests, 40 rules tests, typecheck, lint, and format pass | Steps 1 to 4 and the Home checklist cards confirmed on a Redmi Note 11. The unit picker and the "Replace the weight?" dialog are confirmed too (checks 1 to 4). Step 5 (Connect everything) is confirmed (all 5 final checks). Several breeds and the plain Weight trend rows are confirmed. A delivered reminder has not been seen yet |
| 7 Sharing | Done | 497 app tests, 41 rules tests, typecheck, lint, and format pass | Share sheet, Join screen, and Remove co-parent are built. The two-account phone test is confirmed on a Redmi Note 11 (steps 1 to 5). A third account being refused is covered by tests only |
| 8 Finish | Done | 585 app tests, 45 rules tests, 9 Worker tests, typecheck, lint, and format pass | Step 1 (Records tab) is confirmed on a Redmi Note 11. Step 2 (Settings) is confirmed too (all 6 checks). Step 3 (Polish) is confirmed (all 5 checks). Step 4 (Final checks) is confirmed: dialogs and calendar (4 checks), airplane mode (4 checks), and the unsynced sign-out warning (5 checks) |
| 9 Deployment | Not started | — | — |

Status values: `Not started`, `In progress`, `Gate failing`, `Done`. Update this table at each phase boundary.

---

## 5. Risks and Contingencies

| Risk | Trigger signal | Response | Owner |
|---|---|---|---|
| RNFirebase build breaks on Expo SDK 58 / RN 0.88 | Phase 1 `expo run:android` fails on Gradle/config plugin | Pin last known good versions; use Expo config plugin setup from RNFirebase docs for SDK 58; if blocked, fall back to bare dev build with same code | Builder |
| Firestore `getAfter` join rules fail to evaluate as designed | Phase 2 rules tests for join fail | Rework the join proof inside rules until TEST-9 passes: keep all three join writes plus the invite status change in one atomic transaction and check the invite doc through `getAfter(pet.pendingInviteCode)`; if the cross-document chain cannot be expressed, reject the transaction in the pet rule unless the invite is already `used` by the requester and the invite rule requires the pet's post-state `memberUids` and cleared `pendingInviteCode`. Do not ship without TEST-9 passing | Builder |
| Emulator not available (JDK/ports) | `npm run test:rules` fails to start | Install JDK 21, change port, check firewall; do not skip rules tests | Builder |
| Google OAuth setup delays | No Google credentials yet | Ship email-only; Google button shows not-configured copy | Builder |
| Offline listener/selectors slow on low-end phone | Home > 2 s warm | Memoize selectors, limit listeners, avoid re-render storms | Builder |
| Two-device testing unavailable | Only one phone | Use one phone + Android emulator with second account | Builder |
| Firestore Spark quota hit during dev | Console warnings/denied | Rules tests on emulator; real project only for device tests; reduce listeners | Builder |
| EAS iOS build not configured | No Apple account/mac | Android-only test in v1; documented | User |

---

## 6. Failure and Loophole Review

### 6.1 Areas to Check

Covered: offline durability, auth/session, rules bypass, invite lifecycle, concurrent edits, photo size, time zones, reminders, sign-out, removed-member cache, backups, stale names, quota.

### 6.2 Failure Register

| ID | Area | Failure / loophole | Impact | Mitigation | Status |
|---|---|---|---|---|---|
| FAIL-1 | Offline | Firebase JS SDK has no on-disk Firestore cache on React Native; offline data lost on app restart | Offline feature broken | Use React Native Firebase native modules (A2, ADR-1) | Resolved by design |
| FAIL-2 | Offline | First sign-in or token refresh offline fails; user cannot enter app | Blocked at clinic | Existing native session restores from cache; copy "You're offline. Connect to sign in." for new login; manual script covers | Resolved by design |
| FAIL-3 | Time zones | Date-only values stored as timestamps shift across zones | Wrong due dates/birthdays | `YYYY-MM-DD` strings everywhere (ADR-4); no timestamp dates | Resolved by design |
| FAIL-4 | Photo | Base64 photo pushes pet doc over Firestore 1 MiB limit | Save fails | Resize 512 px/0.6, retry 384 px/0.5, cap 600,000 chars, rules cap | Resolved by design |
| FAIL-5 | Reminders | Co-parent edits due date; owner's local reminder stale | Missed/late reminder | Rebuild reminders on launch, foreground, and data change; due list always in-app | Resolved by design |
| FAIL-6 | Sharing | Removed co-parent keeps offline cached data until next sync | Privacy leak if device kept offline indefinitely | Rules deny next sync; client permission-denied → sign out + clear cache; residual risk accepted and documented | Accepted residual |
| FAIL-7 | Invites | No server-side rate limit on Firestore `get` of invite by code | Brute-force guessing | 31^10 space, 24 h expiry, no list; Firebase Auth required; worker only rate-limits auth routes | Accepted residual |
| FAIL-8 | Backup | Spark has no managed Firestore backups/exports | Data loss if project deleted/accidentally purged | Personal-use acceptance; export feature later (A17); soft delete protects dog data from accidental UI delete | Accepted residual |
| FAIL-9 | Sharing | Co-parent display name on member doc is stale after profile rename; member docs immutable | Owner sees old name | Accepted v1 limitation; future: allow member to update own displayName only | Accepted limitation |
| FAIL-10 | Sign out | Pending offline writes lost if user signs out | Data loss | Guard: wait 3 s for pending writes; confirm dialog with warning; cancel keeps session | Resolved by design |
| FAIL-11 | Rules | Client could self-add to pet without invite if petId known | Unauthorized access | Pet self-join rule requires consumed invite via `pendingInviteCode` + `getAfter`; TEST-9 covers; pet IDs random | Resolved by design (verify in Phase 2) |
| FAIL-12 | Photo or notes | Very large notes/allergies exceed doc limits | Save fails | Per-field caps in rules + client; photo cap; total non-photo fields small | Resolved by design |
| FAIL-13 | Concurrent edits | Two parents edit same field offline; last write wins silently overwrites | Lost edit | Accepted by user (A9); partial-field writes merge different fields; "Edited by" line; no field-level merge | Accepted by user |
| FAIL-14 | Listener | Removing a pet while its listeners active triggers permission-denied loops | Crash/error spam | OP-14 handler runs once, detaches listeners, signs out | Resolved by design (test Phase 7) |
| FAIL-15 | Invite expiry | Owner's sheet shows expired code still "active" locally | Confusing UX | Client computes remaining time from `expiresAt`; expired shows create-new instead of send | Resolved by design |

### 6.3 Severity

Critical = data loss or unauthorized access to health data. High = sharing/offline feature broken. Medium = wrong info shown or stale. Low = confusing UI.

| Failure | Severity |
|---|---|
| FAIL-1, FAIL-6, FAIL-10, FAIL-11, FAIL-13 | Critical / High (all resolved or accepted explicitly) |
| FAIL-2, FAIL-4, FAIL-5, FAIL-9, FAIL-14 | High / Medium (resolved or accepted limitation) |
| FAIL-3, FAIL-7, FAIL-8, FAIL-12, FAIL-15 | Medium / Low (resolved or accepted residual) |

### 6.4 Rules

- A failure stays `Open` until its mitigation exists in code and has a test or a documented manual check.
- No P0 feature ships with an `Open` Critical failure.
- Residual risks must be approved by the user (A9, FAIL-6, FAIL-7, FAIL-8, FAIL-9, FAIL-13 were approved in planning).
- New loopholes found during build get a new FAIL ID here before fixing.

### 6.5 Review Prompt

```
Review the current diff against BLUEPRINT.md Doc 4 §8 and §6.2.
For each item: is it a real failure or loophole? Severity? Mitigation present and tested?
Check especially: rules bypass via partial writes or extra fields; invite lifecycle; date handling; photo cap; pending-write/sign-out; removed-member cache.
Report findings only, no praise. Add new FAIL IDs to Doc 5 §6.2 if needed.
```

---

## 7. Adding a Feature After v1

### 7.1 Steps

1. Add the requirement to `BLUEPRINT.md` (PRD story + FR, schema change if any, rules change, design spec).
2. Update rules + tests first if data shape changes.
3. Implement data layer + unit tests, then UI + screen tests.
4. Update Doc 4 traceability and Doc 5 progress.
5. Run all gates; manual smoke on device.

### 7.2 Feature Log

| Date | Feature | Docs updated | Phase/commit | Notes |
|---|---|---|---|---|
| 2026-12-23 | v0.1 blueprint created | all | — | Initial approved scope |

### 7.3 Feature Prompt

```
I want to add <feature> to Colicare.
Update BLUEPRINT.md: PRD (story FR), Doc 4 (schema/rules/index), Doc 3 (screens/components/copy) if UI.
Then implement per the updated docs: rules + tests first, then data layer, then UI, then gates.
Keep existing IDs; add new ones. Do not break existing rules tests.
```

---

# APPENDIX

## Revision History

| Version | Date | Author | Changes |
|---|---|---|---|
| 0.1 | 2026-12-23 | Chris | Initial blueprint: PRD, TRD, App Flow + Design, Backend Schema, Implementation Plan |

## ID Index

| Prefix | Meaning | Where defined |
|---|---|---|
| A# | Assumption / constraint | G.2 |
| OBJ-# | Objective | Doc 1 §2.2 |
| US-# | User story | Doc 1 §3.1 |
| FR-# | Functional requirement | Doc 1 §3.2 |
| NFR-# | Non-functional requirement | Doc 1 §3.3 |
| M-# | Success metric | Doc 1 §5.2 |
| TR-# | Technical goal | Doc 2 §1.2 |
| ADR-# | Architecture decision | Doc 2 §2.8 |
| OP-# | Client data operation | Doc 2 §3.4 |
| SEC-# | Security control | Doc 2 §4.1, §4.2 |
| TEST-# | Test case | Doc 2 §4.6 |
| DEP-# | Deployment monitoring item | Doc 2 §5.7 |
| FLOW-# | User flow | Doc 3 Part A §4 |
| SCR-# | Screen | Doc 3 Part A §2, §6 |
| CMP-# | Component | Doc 3 Part B §6 |
| SG-# | Schema goal | Doc 4 §1.2 |
| TBL-# | Firestore collection/table | Doc 4 §4 |
| C-# | Data constraint | Doc 4 §5 |
| IDX-# | Firestore index | Doc 4 §7 |
| Q-# | Critical query | Doc 4 §11 |
| U-# | Selector / computation rule | Doc 4 §4 (TBL-4 notes) |
| FAIL-# | Failure / loophole | Doc 5 §6.2 |

## Links

- Login look and palette source: `C:\Users\chris\Downloads\pet care.html` (identical to `Syncore log in.html`)
- Syncore auth reference: `https://github.com/Mr-Dbina/syncore` (local temp clone: `C:\Users\chris\AppData\Local\Temp\opencode\syncore-ref`)
- Blueprint template: `C:\Users\chris\Downloads\BLUEPRINT.md`
- Repo root: `c:\Projects\coli`

