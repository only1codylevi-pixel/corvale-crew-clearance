# Corvale Crew Clearance

A Vite, React and TypeScript demo for the fictional Corvale Event Crew’s Manchester office. Bookers can choose an event date and see who is cleared and why. Compliance can import CSV records, review evidence, see a document history and copy follow-up drafts. Demo data and changes are stored in the browser.

[Live Netlify demo](https://corvale-crew-clearance.netlify.app) · [Project memo](MEMO.md) · [Architecture and workflow](docs/ARCHITECTURE.md)

## Run locally

Requires Node.js 22.12 or later.

```bash
npm ci
npm run dev
```

Open the local URL shown by Vite. Use **Reset demo data** in the footer to restore the original 20 fictional records.

## Test and build

```bash
npm test
npm run build
```

Vitest covers clearance boundaries, right-to-work document precedence, approval history, chase drafts and CSV validation.

## Clearance rules

- Everyone needs a right-to-work check and public liability insurance.
- British and Irish passports have no expiry for this clearance purpose. An approved passport takes precedence over a newer pending or expired visa.
- A time-limited visa must have an expiry on or after the event date.
- A required document counts only when approved and valid for the event date.
- Expiring on the event date counts as valid.
- Missing, expired, rejected, or undated evidence that needs a date makes the person **Not cleared**.
- When no blocker exists, pending required evidence makes the person **Needs approval**.
- When all required evidence is approved and valid, an expiry within 30 days after the event makes the person **Expiring soon**; otherwise they are **Cleared**.

All status decisions are made by the pure `getClearance(crewMember, eventDate)` function in `src/clearance.ts`.

## Role-ticket assumptions

| Role | Required ticket(s) |
| --- | --- |
| Stagehand | CSCS card + First aid |
| Site crew | CSCS card + First aid |
| Rigger | Rigging qualification |
| Plant operator (MEWP) | IPAF |
| Plant operator (towers) | PASMA |
| Plant operator (forklift) | Forklift ticket |

These are demo assumptions, not a complete statement of UK law or a production compliance policy.

## Compliance tools

- Use **Chase** on a crew record or in **Compliance → Crew to chase** to copy a WhatsApp or email draft based on the selected event date. Corvale only creates the draft.
- Select **Sam Oyelaran** or **Leanne Whitaker** in the header. Adds, updates, approvals and rejections appear newest first under **History**. Notes are optional for other actions and required for rejection.
- In **Crew → Import spreadsheet**, download the sample or choose a CSV. Columns are `name,role,document_type,expiry_date,right_to_work_type`. Use `YYYY-MM-DD` or leave expiry blank. For a generic `Right to work` document, select `passport_uk_ie` or `visa` in the CSV. Leave that field blank for other documents.
- The preview highlights invalid rows, including conflicting roles for an existing name. Confirm to import valid rows only. Matching names are case-insensitive. Replacing a document creates a pending record and a history entry. A required expiry left blank still blocks clearance under the existing rules.

## What I’d build next

- AI-assisted reading of uploaded photos and PDFs to pre-fill document type and expiry date for Sam to confirm.
- WhatsApp and email intake into one traceable compliance inbox.
- Automatic renewal reminders to crew before required documents expire.

Intentionally out of scope: OCR/AI ingestion, WhatsApp or email integration, booking/scheduling, crew messaging, and login.
