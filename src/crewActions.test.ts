import { describe, expect, it } from 'vitest'
import { getClearance } from './clearance'
import { chaseDraft, reviewEvidence, saveEvidence } from './crewActions'
import { importRows, previewCsv, sampleCsv } from './csvImport'
import { demoCrew } from './demoData'

const actor = 'Leanne Whitaker'
const date = '2026-12-20'
const context = { actor, timestamp: '2026-12-20T10:00:00Z', id: 'action-1' } as const
const headers = sampleCsv.split('\r\n')[0]

describe('chase drafts', () => {
  it('uses the first name and lists only the affected documents and dates', () => {
    const chioma = demoCrew.find((person) => person.id === 'c03')!
    const person = { ...chioma, documents: chioma.documents.filter((document) => document.type !== 'Rigging qualification') }
    const message = chaseDraft(person, date, 'WhatsApp', actor)
    expect(message).toContain('Hi Chioma,')
    expect(message).toContain('Time-limited visa — expires 15 Dec 2026, before the event')
    expect(message).toContain('Rigging qualification — missing')
    expect(message).not.toContain('Public liability insurance')
    expect(message).toContain('clear photo or PDF')
  })

  it('supports email wording and highlights an expiry on the event date', () => {
    const ben = demoCrew.find((person) => person.id === 'c02')!
    expect(chaseDraft(ben, date, 'Email', actor)).toMatch(/^Subject: Crew documents for 20 Dec 2026/)
    expect(chaseDraft(ben, date, 'Email', actor)).toContain('Public liability insurance — expires 20 Dec 2026')
    expect(chaseDraft(demoCrew[0], date, 'WhatsApp', actor)).toBeNull()
  })
})

describe('document history', () => {
  it('records add, update and approval with the actor, timestamp and trimmed note', () => {
    const george = demoCrew.find((person) => person.id === 'c07')!
    const document = { id: 'rig', type: 'Rigging qualification', expiryDate: '2028-01-01', approvalState: 'approved', updatedAt: context.timestamp } as const
    const added = saveEvidence(george, document, context)
    const updated = saveEvidence(added, { ...document, id: 'rig-new' }, { ...context, id: 'action-2' })
    const approved = reviewEvidence(updated, 'rig-new', 'approved', { ...context, id: 'action-3' }, ' Checked certificate ')
    expect(updated.documents.filter((item) => item.type === document.type)).toHaveLength(1)
    expect(updated.documents.at(-1)?.approvalState).toBe('pending')
    expect(approved.history?.map((entry) => entry.action)).toEqual(['Approved', 'Updated', 'Added'])
    expect(approved.history?.[0]).toMatchObject({ actor, documentType: document.type, timestamp: context.timestamp, note: 'Checked certificate' })
    expect(getClearance(approved, date).status).toBe('cleared')
  })

  it('requires a reason to reject and records it once', () => {
    const elliot = demoCrew.find((person) => person.id === 'c05')!
    expect(reviewEvidence(elliot, 'c05-pasma', 'rejected', context, '  ')).toBe(elliot)
    const rejected = reviewEvidence(elliot, 'c05-pasma', 'rejected', context, 'Unreadable')
    expect(rejected.history?.[0]).toMatchObject({ action: 'Rejected', note: 'Unreadable' })
    expect(reviewEvidence(rejected, 'c05-pasma', 'approved', context)).toBe(rejected)
    expect(getClearance(rejected, date).status).toBe('not-cleared')
  })
})

describe('CSV imports', () => {
  it('accepts all five sample rows and records pending evidence and history', () => {
    const rows = previewCsv(sampleCsv, demoCrew)
    expect(rows).toHaveLength(5)
    expect(rows.every((row) => row.issues.length === 0)).toBe(true)
    let id = 0
    const imported = importRows(demoCrew, rows, actor, context.timestamp, () => String(++id))
    const maya = imported.find((person) => person.name === 'Maya Foster')!
    expect(maya.documents).toHaveLength(3)
    expect(maya.documents.every((document) => document.approvalState === 'pending')).toBe(true)
    expect(maya.history?.[0]).toMatchObject({ actor, action: 'Added', note: 'Imported from CSV' })
    expect(getClearance(maya, date).status).toBe('needs-approval')
  })

  it('flags bad dates and unknown roles, and handles quoted names and blank expiry', () => {
    const rows = previewCsv([headers,
      '"Taylor, Alex",Rigger,Rigging qualification,,',
      'Wrong Role,Unknown,First aid,2027-02-29,',
      'Amina Khan,Rigger,Rigging qualification,2028-02-29,',
    ].join('\n'), demoCrew)
    expect(rows[0].document).toMatchObject({ name: 'Taylor, Alex', expiryDate: null })
    expect(rows[1].issues).toEqual(['Unknown role', 'Use a valid date in YYYY-MM-DD format'])
    expect(rows[2].issues).toEqual(['Role differs from Stagehand'])
  })

  it('keeps existing identities and skips invalid or duplicate rows when importing', () => {
    const rows = previewCsv([headers,
      'amina khan,Stagehand,First aid,2028-02-29,',
      'Amina Khan,Stagehand,First aid,2028-02-29,',
      'Wrong Role,Unknown,First aid,2028-01-01,',
    ].join('\n'), demoCrew)
    expect(rows[1].issues).toContain('Duplicate document for this person')
    let id = 0
    const result = importRows(demoCrew, rows, actor, context.timestamp, () => String(++id))
    expect(result).toHaveLength(demoCrew.length)
    expect(result[0]).toMatchObject({ id: demoCrew[0].id, name: 'Amina Khan', history: [{ action: 'Updated' }] })
    expect(result[0].documents.find((document) => document.type === 'First aid')?.approvalState).toBe('pending')
  })
})
