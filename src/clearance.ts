import type { ClearanceResult, CrewDocument, CrewMember, DocumentType, RequirementCheck, Role } from './types'

export const roleRequirements: Record<Role, DocumentType[]> = {
  Stagehand: ['CSCS card', 'First aid'],
  'Site crew': ['CSCS card', 'First aid'],
  Rigger: ['Rigging qualification'],
  'Plant operator (MEWP)': ['IPAF'],
  'Plant operator (towers)': ['PASMA'],
  'Plant operator (forklift)': ['Forklift ticket'],
}

const noExpiryAllowed = new Set<DocumentType>(['British passport', 'Irish passport', 'British or Irish passport'])
export const requiresExpiry = (type: DocumentType) => !noExpiryAllowed.has(type)

export const formatDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  )

const daysBetween = (from: string, to: string) => {
  const start = new Date(`${from}T00:00:00Z`).getTime()
  const end = new Date(`${to}T00:00:00Z`).getTime()
  return Math.round((end - start) / 86_400_000)
}

const newest = (documents: CrewDocument[]) =>
  [...documents].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null

const checkDocument = (label: string, document: CrewDocument | null, eventDate: string): RequirementCheck => {
  if (!document) {
    return { label, document, outcome: 'missing', reason: `${label} is missing` }
  }

  if (document.approvalState === 'rejected') {
    return { label, document, outcome: 'rejected', reason: `${document.type} was rejected` }
  }

  const expiry = requiresExpiry(document.type) ? document.expiryDate : null
  if (!expiry && requiresExpiry(document.type)) {
    return { label, document, outcome: 'no-expiry', reason: `${document.type} has no expiry date` }
  }

  if (expiry && expiry < eventDate) {
    return {
      label,
      document,
      outcome: 'expired',
      reason: `${document.type} expires ${formatDate(expiry)}, before the event`,
    }
  }

  if (document.approvalState === 'pending') {
    return { label, document, outcome: 'pending', reason: `${document.type} is pending approval` }
  }

  if (expiry && daysBetween(eventDate, expiry) <= 30) {
    return {
      label,
      document,
      outcome: 'expiring-soon',
      reason: `${document.type} expires ${formatDate(expiry)}, within 30 days of the event`,
    }
  }

  return { label, document, outcome: 'valid', reason: `${document.type} is approved and valid` }
}

/** Pure clearance engine. The event date must be an ISO calendar date (YYYY-MM-DD). */
export function getClearance(crewMember: CrewMember, eventDate: string): ClearanceResult {
  const rightToWorkDocs = crewMember.documents.filter((document) =>
    noExpiryAllowed.has(document.type) || document.type === 'Time-limited visa',
  )
  const latestRightToWork = newest(rightToWorkDocs)
  const latestCheck = checkDocument('Right to work check', latestRightToWork, eventDate)
  const approvedPassport = latestRightToWork?.type === 'Time-limited visa'
    && latestCheck.outcome !== 'valid' && latestCheck.outcome !== 'expiring-soon'
    ? newest(rightToWorkDocs.filter((document) =>
      noExpiryAllowed.has(document.type) && document.approvalState === 'approved',
    ))
    : null
  const checks: RequirementCheck[] = [
    approvedPassport ? checkDocument('Right to work check', approvedPassport, eventDate) : latestCheck,
    checkDocument(
      'Public liability insurance',
      newest(crewMember.documents.filter((document) => document.type === 'Public liability insurance')),
      eventDate,
    ),
    ...roleRequirements[crewMember.role].map((type) =>
      checkDocument(type, newest(crewMember.documents.filter((document) => document.type === type)), eventDate),
    ),
  ]

  const blockers = checks.filter((check) => ['missing', 'expired', 'rejected', 'no-expiry'].includes(check.outcome))
  if (blockers.length) {
    const reasons = blockers.map((check) => check.reason)
    return { status: 'not-cleared', reasons, shortReason: reasons.join(' · '), checks }
  }

  const pending = checks.filter((check) => check.outcome === 'pending')
  if (pending.length) {
    const reasons = pending.map((check) => check.reason)
    return { status: 'needs-approval', reasons, shortReason: reasons.join(' · '), checks }
  }

  const expiring = checks.filter((check) => check.outcome === 'expiring-soon')
  if (expiring.length) {
    const reasons = expiring.map((check) => check.reason)
    return { status: 'expiring-soon', reasons, shortReason: reasons.join(' · '), checks }
  }

  return {
    status: 'cleared',
    reasons: ['All required documents are approved and valid for the event date'],
    shortReason: 'All required documents are approved and valid',
    checks,
  }
}
