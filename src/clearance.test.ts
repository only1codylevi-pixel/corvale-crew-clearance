import { describe, expect, it } from 'vitest'
import { getClearance } from './clearance'
import type { ApprovalState, CrewDocument, CrewMember, DocumentType } from './types'

const d = (type: DocumentType, expiryDate: string | null, approvalState: ApprovalState = 'approved'): CrewDocument => ({
  id: type,
  type,
  expiryDate,
  approvalState,
  updatedAt: '2026-01-01T00:00:00Z',
})

const member = (documents: CrewDocument[]): CrewMember => ({
  id: 'test',
  name: 'Test Person',
  role: 'Rigger',
  phone: '07000000000',
  documents,
})

const valid = () => [
  d('British passport', null),
  d('Public liability insurance', '2027-12-31'),
  d('Rigging qualification', '2027-12-31'),
]

describe('getClearance', () => {
  it.each([
    ['British passport', '2027-12-31', 'pending'],
    ['Irish passport', '2026-12-15', 'approved'],
  ] as const)('uses an approved %s over a newer visa with expiry %s and state %s', (passport, expiry, state) => {
    const result = getClearance(member([
      d(passport, null),
      ...valid().slice(1),
      { ...d('Time-limited visa', expiry, state), updatedAt: '2026-12-10T09:00:00Z' },
    ]), '2026-12-20')
    expect(result.status).toBe('cleared')
    expect(result.checks[0].document?.type).toBe(passport)
  })

  it('clears someone when every requirement is approved and valid', () => {
    expect(getClearance(member(valid()), '2026-12-20').status).toBe('cleared')
  })

  it('accepts a document expiring exactly on the event date', () => {
    const documents = valid()
    documents[1] = d('Public liability insurance', '2026-12-20')
    expect(getClearance(member(documents), '2026-12-20').status).toBe('expiring-soon')
  })

  it('accepts a British passport with no expiry', () => {
    expect(getClearance(member(valid()), '2026-12-20').status).toBe('cleared')
  })

  it('accepts an Irish passport with no expiry', () => {
    const documents = valid()
    documents[0] = d('Irish passport', null)
    expect(getClearance(member(documents), '2026-12-20').status).toBe('cleared')
  })

  it('rejects a visa that expires before a near-future event', () => {
    const documents = valid()
    documents[0] = d('Time-limited visa', '2026-12-15')
    const result = getClearance(member(documents), '2026-12-20')
    expect(result.status).toBe('not-cleared')
    expect(result.shortReason).toContain('before the event')
  })

  it('marks a complete new document set as needing approval', () => {
    const documents = valid()
    documents[2] = d('Rigging qualification', '2027-12-31', 'pending')
    expect(getClearance(member(documents), '2026-12-20').status).toBe('needs-approval')
  })

  it('does not count a rejected document', () => {
    const documents = valid()
    documents[2] = d('Rigging qualification', '2027-12-31', 'rejected')
    expect(getClearance(member(documents), '2026-12-20').status).toBe('not-cleared')
  })

  it('does not clear a rigger with no rigging qualification', () => {
    expect(getClearance(member(valid().slice(0, 2)), '2026-12-20').shortReason).toContain('Rigging qualification is missing')
  })

  it('marks an otherwise cleared person expiring within 30 days as expiring soon', () => {
    const documents = valid()
    documents[1] = d('Public liability insurance', '2027-01-19')
    expect(getClearance(member(documents), '2026-12-20').status).toBe('expiring-soon')
  })

  it('is valid before expiry and not cleared after expiry', () => {
    const documents = valid()
    documents[1] = d('Public liability insurance', '2027-02-01')
    expect(getClearance(member(documents), '2027-01-02').status).toBe('expiring-soon')
    expect(getClearance(member(documents), '2027-02-02').status).toBe('not-cleared')
  })

  it('lists every blocker, including a missing ticket and expired insurance', () => {
    const result = getClearance(
      member([d('British passport', null), d('Public liability insurance', '2026-12-01')]),
      '2026-12-20',
    )
    expect(result.reasons).toHaveLength(2)
    expect(result.shortReason).toContain('Rigging qualification is missing')
  })

  it('does not guess when a required expiring document has no expiry', () => {
    const documents = valid()
    documents[1] = d('Public liability insurance', null)
    expect(getClearance(member(documents), '2026-12-20').shortReason).toContain('has no expiry date')
  })

  it('lets a blocking rejected document outrank a pending one', () => {
    const documents = [
      d('British passport', null),
      d('Public liability insurance', '2027-12-31', 'pending'),
      d('Rigging qualification', '2027-12-31', 'rejected'),
    ]
    expect(getClearance(member(documents), '2026-12-20').status).toBe('not-cleared')
  })
})
