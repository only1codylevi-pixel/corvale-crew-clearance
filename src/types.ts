export type Role =
  | 'Stagehand'
  | 'Site crew'
  | 'Rigger'
  | 'Plant operator (MEWP)'
  | 'Plant operator (towers)'
  | 'Plant operator (forklift)'

export type DocumentType =
  | 'British passport'
  | 'Irish passport'
  | 'British or Irish passport'
  | 'Time-limited visa'
  | 'Public liability insurance'
  | 'CSCS card'
  | 'First aid'
  | 'Rigging qualification'
  | 'IPAF'
  | 'PASMA'
  | 'Forklift ticket'

export type ApprovalState = 'approved' | 'pending' | 'rejected'

export interface CrewDocument {
  id: string
  type: DocumentType
  expiryDate: string | null
  approvalState: ApprovalState
  updatedAt: string
}

export interface CrewMember {
  id: string
  name: string
  role: Role
  phone: string
  documents: CrewDocument[]
  history?: HistoryEntry[]
}

export const reviewers = ['Sam Oyelaran', 'Leanne Whitaker'] as const
export type Reviewer = typeof reviewers[number]
export type HistoryEntry = {
  id: string
  action: 'Added' | 'Updated' | 'Approved' | 'Rejected'
  documentType: DocumentType
  actor: Reviewer
  timestamp: string
  note?: string
}

export type ClearanceStatus = 'cleared' | 'expiring-soon' | 'needs-approval' | 'not-cleared'

export interface RequirementCheck {
  label: string
  document: CrewDocument | null
  outcome: 'valid' | 'expiring-soon' | 'pending' | 'missing' | 'expired' | 'rejected' | 'no-expiry'
  reason: string
}

export interface ClearanceResult {
  status: ClearanceStatus
  reasons: string[]
  shortReason: string
  checks: RequirementCheck[]
}
