import { saveEvidence } from './crewActions'
import { allRoles, editableDocumentTypes } from './demoData'
import type { CrewMember, DocumentType, Reviewer, Role } from './types'

const headers = ['name', 'role', 'document_type', 'expiry_date', 'right_to_work_type'] as const
const passportTypes: DocumentType[] = ['British passport', 'Irish passport', 'British or Irish passport']
const rightToWork = (type: DocumentType) => passportTypes.includes(type) || type === 'Time-limited visa'
const normalise = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()

export const sampleCsv = [
  headers.join(','),
  'Maya Foster,Rigger,Right to work,,passport_uk_ie',
  'Maya Foster,Rigger,Rigging qualification,2028-06-30,',
  'Maya Foster,Rigger,Public liability insurance,2028-01-31,',
  'Robin Blake,Stagehand,Right to work,2028-03-15,visa',
  'Robin Blake,Stagehand,First aid,2028-09-10,',
].join('\r\n') + '\r\n'

// This parser accepts quoted commas, line breaks and escaped double quotes.
function readCsv(text: string): string[][] {
  const records: string[][] = []
  let row: string[] = [], field = '', quoted = false, closedQuote = false
  const endField = () => { row.push(field.trim()); field = ''; closedQuote = false }
  const endRow = () => { endField(); records.push(row); row = [] }
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { field += '"'; index++ }
      else if (char === '"') { quoted = false; closedQuote = true }
      else field += char
    } else if (char === ',') endField()
    else if (char === '\r' || char === '\n') {
      endRow()
      if (char === '\r' && text[index + 1] === '\n') index++
    } else if (char === '"' && !field && !closedQuote) quoted = true
    else if (closedQuote ? !/\s/.test(char) : char === '"') throw new Error('Check the quotation marks in the CSV.')
    else if (!closedQuote) field += char
  }
  if (quoted) throw new Error('The CSV contains an unclosed quoted field.')
  if (row.length || field || closedQuote) endRow()
  return records
}

type ImportDocument = { name: string; role: Role; type: DocumentType; expiryDate: string | null }
type PreviewRow = { number: number; fields: string[]; issues: string[]; document?: ImportDocument }

export function previewCsv(text: string, crew: CrewMember[]): PreviewRow[] {
  const [header, ...records] = readCsv(text.replace(/^\uFEFF/, ''))
  if (!header || header.length !== headers.length || headers.some((key) => !header.includes(key))) {
    throw new Error(`Use these five column names: ${headers.join(', ')}.`)
  }
  const knownRoles = new Map(crew.map((person) => [normalise(person.name), person.role]))
  const seen = new Set<string>()
  const rows: PreviewRow[] = []
  records.forEach((record, index) => {
    if (!record.some(Boolean)) return
    const fields = headers.map((key) => record[header.indexOf(key)] ?? '')
    const [name, roleLabel, typeLabel, expiry, rtw] = fields
    const issues: string[] = []
    if (record.length !== headers.length) issues.push('Expected five columns')
    if (!name) issues.push('Name is required')
    const nameKey = normalise(name)
    const role = allRoles.find((item) => normalise(item) === normalise(roleLabel))
    if (!role) issues.push('Unknown role')
    const previousRole = knownRoles.get(nameKey)
    if (role && previousRole && role !== previousRole) issues.push(`Role differs from ${previousRole}`)
    const date = /^\d{4}-\d{2}-\d{2}$/.test(expiry) ? new Date(`${expiry}T00:00:00Z`) : null
    if (expiry && (!date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== expiry || expiry.startsWith('0000'))) {
      issues.push('Use a valid date in YYYY-MM-DD format')
    }
    let type = [...editableDocumentTypes, ...passportTypes].find((item) => normalise(item) === normalise(typeLabel))
    if (['right to work', 'right to work check', 'right_to_work'].includes(normalise(typeLabel))) {
      type = rtw === 'passport_uk_ie' ? 'British or Irish passport' : rtw === 'visa' ? 'Time-limited visa' : undefined
      if (!type) issues.push('Right to work requires passport_uk_ie or visa')
    } else if (!type) issues.push('Unknown document type')
    if (rtw && (rtw !== 'passport_uk_ie' && rtw !== 'visa' || (type && (rtw === 'visa' ? type !== 'Time-limited visa' : !passportTypes.includes(type))))) {
      issues.push('Right-to-work type does not match the document')
    }
    if (type && passportTypes.includes(type) && expiry) issues.push('Leave passport expiry blank for this check')
    const key = JSON.stringify([nameKey, type && rightToWork(type) ? 'right to work' : type])
    if (seen.has(key)) issues.push('Duplicate document for this person')
    const row: PreviewRow = { number: index + 2, fields, issues }
    if (role && type && !issues.length) {
      row.document = { name, role, type, expiryDate: expiry || null }
      seen.add(key)
      knownRoles.set(nameKey, role)
    }
    rows.push(row)
  })
  if (!rows.length) throw new Error('The CSV has no data rows.')
  return rows
}

export function importRows(crew: CrewMember[], rows: PreviewRow[], actor: Reviewer, timestamp: string, newId: () => string): CrewMember[] {
  const people = new Map(crew.map((person) => [normalise(person.name), person]))
  for (const { document } of rows) {
    if (!document) continue
    const { name, role, type, expiryDate } = document
    const key = normalise(name)
    const previous = people.get(key) ?? { id: newId(), name, role, phone: '', documents: [] }
    const currentPassport = passportTypes.includes(type) ? [...previous.documents]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .find((item) => passportTypes.includes(item.type)) : undefined
    people.set(key, saveEvidence(previous, { id: newId(), type, expiryDate, approvalState: 'pending', updatedAt: timestamp },
      { id: newId(), timestamp, actor }, 'Imported from CSV', currentPassport?.id))
  }
  return [...people.values()]
}
