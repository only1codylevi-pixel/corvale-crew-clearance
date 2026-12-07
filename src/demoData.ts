import type { ApprovalState, CrewDocument, CrewMember, DocumentType, Role } from './types'

const doc = (
  id: string,
  type: DocumentType,
  expiryDate: string | null,
  approvalState: ApprovalState = 'approved',
  updatedAt = '2026-11-01T09:00:00Z',
): CrewDocument => ({ id, type, expiryDate, approvalState, updatedAt })

const roleDoc: Record<Role, [DocumentType, string]> = {
  Stagehand: ['CSCS card', '2027-08-31'],
  'Site crew': ['CSCS card', '2027-07-30'],
  Rigger: ['Rigging qualification', '2027-04-15'],
  'Plant operator (MEWP)': ['IPAF', '2027-09-20'],
  'Plant operator (towers)': ['PASMA', '2027-05-10'],
  'Plant operator (forklift)': ['Forklift ticket', '2027-06-12'],
}

const standardDocuments = (prefix: string, role: Role): CrewDocument[] => {
  const [ticket, ticketExpiry] = roleDoc[role]
  const documents = [
    doc(`${prefix}-rtw`, 'British passport', null),
    doc(`${prefix}-pli`, 'Public liability insurance', '2027-12-31'),
    doc(`${prefix}-ticket`, ticket, ticketExpiry),
  ]
  if (role === 'Stagehand' || role === 'Site crew') {
    documents.push(doc(`${prefix}-firstaid`, 'First aid', '2027-03-31'))
  }
  return documents
}

const crew = (id: string, name: string, role: Role, documents = standardDocuments(id, role)): CrewMember => ({
  id,
  name,
  role,
  phone: `07${String(700000000 + Number(id.replace(/\D/g, ''))).slice(0, 9)}`,
  documents,
})

export const demoCrew: CrewMember[] = [
  crew('c01', 'Amina Khan', 'Stagehand'),
  crew('c02', 'Ben Cartwright', 'Site crew', [
    doc('c02-rtw', 'British passport', null),
    doc('c02-pli', 'Public liability insurance', '2026-12-20'),
    doc('c02-cscs', 'CSCS card', '2027-06-30'),
    doc('c02-firstaid', 'First aid', '2027-02-20'),
  ]),
  crew('c03', 'Chioma Okafor', 'Rigger', [
    doc('c03-rtw', 'Time-limited visa', '2026-12-15'),
    doc('c03-pli', 'Public liability insurance', '2027-10-01'),
    doc('c03-rig', 'Rigging qualification', '2027-05-01'),
  ]),
  crew('c04', 'Danielle Murphy', 'Plant operator (MEWP)', [
    doc('c04-rtw', 'Irish passport', null),
    doc('c04-pli', 'Public liability insurance', '2027-06-01'),
    doc('c04-ipaf', 'IPAF', '2027-06-01'),
  ]),
  crew('c05', 'Elliot Price', 'Plant operator (towers)', [
    doc('c05-rtw', 'British passport', null),
    doc('c05-pli', 'Public liability insurance', '2027-06-01'),
    doc('c05-pasma', 'PASMA', '2027-07-10', 'pending', '2026-12-06T14:00:00Z'),
  ]),
  crew('c06', 'Farah Mahmood', 'Plant operator (forklift)', [
    doc('c06-rtw', 'British passport', null),
    doc('c06-pli', 'Public liability insurance', '2027-06-01'),
    doc('c06-fork', 'Forklift ticket', '2027-06-01', 'rejected', '2026-12-05T11:00:00Z'),
  ]),
  crew('c07', 'George Mensah', 'Rigger', [
    doc('c07-rtw', 'British passport', null),
    doc('c07-pli', 'Public liability insurance', '2027-09-01'),
  ]),
  crew('c08', 'Holly Spencer', 'Stagehand', [
    doc('c08-rtw', 'British passport', null),
    doc('c08-pli', 'Public liability insurance', '2026-12-29'),
    doc('c08-cscs', 'CSCS card', '2027-11-30'),
    doc('c08-firstaid', 'First aid', '2027-04-30'),
  ]),
  crew('c09', 'Idris Bello', 'Site crew'),
  crew('c10', 'Jess Ward', 'Rigger'),
  crew('c11', 'Kieran Doyle', 'Plant operator (MEWP)'),
  crew('c12', 'Laila Hussain', 'Plant operator (towers)'),
  crew('c13', 'Marcus Webb', 'Plant operator (forklift)'),
  crew('c14', 'Nadia Ali', 'Stagehand', [
    doc('c14-rtw', 'Time-limited visa', '2027-09-10'),
    doc('c14-pli', 'Public liability insurance', '2027-02-10'),
    doc('c14-cscs', 'CSCS card', '2027-12-12'),
    doc('c14-firstaid', 'First aid', '2027-07-07'),
  ]),
  crew('c15', 'Owen Hughes', 'Site crew', [
    doc('c15-rtw', 'British passport', null),
    doc('c15-pli', 'Public liability insurance', null),
    doc('c15-cscs', 'CSCS card', '2027-04-10'),
    doc('c15-firstaid', 'First aid', '2027-05-10'),
  ]),
  crew('c16', 'Priya Shah', 'Rigger'),
  crew('c17', 'Reece Thompson', 'Plant operator (MEWP)', [
    doc('c17-rtw', 'British passport', null),
    doc('c17-pli', 'Public liability insurance', '2027-08-30'),
    doc('c17-ipaf', 'IPAF', '2027-03-01', 'pending', '2026-12-07T08:30:00Z'),
  ]),
  crew('c18', 'Sofia Martins', 'Plant operator (towers)', [
    doc('c18-rtw', 'Time-limited visa', '2028-01-20'),
    doc('c18-pli', 'Public liability insurance', '2027-10-10'),
    doc('c18-pasma', 'PASMA', '2027-10-10'),
  ]),
  crew('c19', 'Tariq Aziz', 'Plant operator (forklift)'),
  crew('c20', 'Yasmin Clarke', 'Stagehand', [
    doc('c20-rtw', 'British passport', null),
    doc('c20-pli', 'Public liability insurance', '2026-11-30'),
    doc('c20-cscs', 'CSCS card', '2027-11-30'),
    doc('c20-firstaid', 'First aid', '2027-03-30'),
  ]),
]

export const allRoles: Role[] = Object.keys(roleDoc) as Role[]

export const editableDocumentTypes: DocumentType[] = [
  'British passport',
  'Irish passport',
  'Time-limited visa',
  'Public liability insurance',
  'CSCS card',
  'First aid',
  'Rigging qualification',
  'IPAF',
  'PASMA',
  'Forklift ticket',
]
