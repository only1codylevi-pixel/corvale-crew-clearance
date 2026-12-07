import { formatDate, getClearance } from './clearance'
import type { CrewDocument, CrewMember, HistoryEntry, Reviewer } from './types'

type ActionContext = { actor: Reviewer; timestamp: string; id: string }

function logAction(person: CrewMember, document: CrewDocument, action: HistoryEntry['action'], context: ActionContext, note?: string): HistoryEntry[] {
  return [{ ...context, action, documentType: document.type, note: note?.trim() || undefined }, ...(person.history ?? [])]
}

export function saveEvidence(person: CrewMember, document: CrewDocument, context: ActionContext, note?: string, replacedId?: string): CrewMember {
  const previous = person.documents.find((item) => item.id === replacedId || item.type === document.type)
  return {
    ...person,
    documents: [...person.documents.filter((item) => item.id !== previous?.id), { ...document, approvalState: 'pending' }],
    history: logAction(person, document, previous ? 'Updated' : 'Added', context, note),
  }
}

export function reviewEvidence(person: CrewMember, documentId: string, decision: 'approved' | 'rejected', context: ActionContext, note?: string): CrewMember {
  const document = person.documents.find((item) => item.id === documentId)
  if (!document || document.approvalState !== 'pending' || (decision === 'rejected' && !note?.trim())) return person
  return {
    ...person,
    documents: person.documents.map((item) => item.id === documentId ? { ...item, approvalState: decision } : item),
    history: logAction(person, document, decision === 'approved' ? 'Approved' : 'Rejected', context, note),
  }
}

export function chaseDraft(person: CrewMember, eventDate: string, channel: 'WhatsApp' | 'Email', actor: Reviewer): string | null {
  const clearance = getClearance(person, eventDate)
  if (clearance.status !== 'not-cleared' && clearance.status !== 'expiring-soon') return null
  const lines = clearance.checks.flatMap(({ label, outcome, document }) => {
    const name = document?.type ?? label
    const expiry = document?.expiryDate ? formatDate(document.expiryDate) : null
    switch (outcome) {
      case 'missing': return [`• ${name} — missing`]
      case 'expired': return [`• ${name} — expires ${expiry}, before the event`]
      case 'expiring-soon': return [`• ${name} — expires ${expiry}`]
      case 'rejected': return [`• ${name} — needs a replacement${expiry ? ` (expiry on file: ${expiry})` : ''}`]
      case 'no-expiry': return [`• ${name} — expiry date missing`]
      default: return []
    }
  })
  const firstName = person.name.trim().split(/\s+/)[0]
  const email = channel === 'Email'
  return [
    ...(email ? [`Subject: Crew documents for ${formatDate(eventDate)}`, ''] : []),
    `Hi ${firstName},`, '',
    email ? `I’m checking your crew documents for ${formatDate(eventDate)}. Could you help us with the following?` :
      `Hope you’re well! A quick heads-up about your crew documents for ${formatDate(eventDate)}:`,
    '', ...lines, '',
    email ? 'Please reply with a clear photo or PDF of each document, with any expiry dates visible.' :
      'Could you send us a clear photo or PDF of each document here, with any expiry dates visible?',
    '', 'Thanks!', `${actor} · Corvale Event Crew`,
  ].join('\n')
}
