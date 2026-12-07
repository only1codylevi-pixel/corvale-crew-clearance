import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { chaseDraft } from './crewActions'
import { importRows, previewCsv, sampleCsv } from './csvImport'
import type { CrewMember, Reviewer } from './types'

export function PanelDialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return (
    <dialog ref={dialog} className={`modal feature-dialog${wide ? ' feature-wide' : ''}`} aria-labelledby="feature-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <div className="modal-heading"><h2 id="feature-title">{title}</h2><button onClick={onClose} aria-label="Close">×</button></div>
      {children}
    </dialog>
  )
}

export function ChasePanel({ person, eventDate, actor, onClose }: { person: CrewMember; eventDate: string; actor: Reviewer; onClose: () => void }) {
  const [channel, setChannel] = useState<'WhatsApp' | 'Email'>('WhatsApp')
  const [feedback, setFeedback] = useState('')
  const message = chaseDraft(person, eventDate, channel, actor) ?? ''
  const draft = useRef<HTMLTextAreaElement>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
      setFeedback('Copied to clipboard.')
    } catch {
      draft.current?.select()
      setFeedback('Draft selected. Use your device’s copy command.')
    }
  }
  return (
    <PanelDialog title={`Chase ${person.name}`} onClose={onClose}>
      <div className="channel-toggle" role="group" aria-label="Message wording">
        {(['WhatsApp', 'Email'] as const).map((option) => <button key={option} className="button button-quiet" aria-pressed={channel === option}
          onClick={() => { setChannel(option); setFeedback('') }}>{option}</button>)}
      </div>
      <textarea ref={draft} className="message-draft" aria-label="Message draft" readOnly value={message} rows={11} />
      <div className="modal-actions"><span role="status">{feedback}</span><button className="button button-primary" onClick={copy}>Copy</button></div>
    </PanelDialog>
  )
}

export function ReviewPanel({ name, type, decision, onClose, onConfirm }: {
  name: string; type: string; decision: 'approved' | 'rejected'; onClose: () => void; onConfirm: (note: string) => void
}) {
  const [note, setNote] = useState('')
  const reject = decision === 'rejected'
  return (
    <PanelDialog title={reject ? 'Reject document' : 'Approve document'} onClose={onClose}>
      <p>{name} · {type}</p>
      <form onSubmit={(event) => { event.preventDefault(); if (!reject || note.trim()) onConfirm(note) }}>
        <label className="form-field"><span>{reject ? 'Rejection reason (required)' : 'Note (optional)'}</span>
          <textarea rows={3} value={note} required={reject} onChange={(event) => setNote(event.target.value)} />
        </label>
        <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button>
          <button className="button button-primary" disabled={reject && !note.trim()}>{reject ? 'Reject document' : 'Approve document'}</button></div>
      </form>
    </PanelDialog>
  )
}

export function ImportPanel({ crew, actor, onClose, onImport }: {
  crew: CrewMember[]; actor: Reviewer; onClose: () => void; onImport: (crew: CrewMember[], count: number) => void
}) {
  const [rows, setRows] = useState<ReturnType<typeof previewCsv>>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const revision = useRef(0)
  const count = rows.filter((row) => row.document).length
  const read = async (file?: File) => {
    const attempt = ++revision.current
    setRows([])
    setError('')
    setLoading(Boolean(file))
    if (!file) return
    try {
      const result = previewCsv(await file.text(), crew)
      if (attempt === revision.current) setRows(result)
    } catch (problem) {
      if (attempt === revision.current) setError(problem instanceof Error ? problem.message : 'Unable to read this CSV.')
    } finally {
      if (attempt === revision.current) setLoading(false)
    }
  }
  return (
    <PanelDialog title="Import spreadsheet" onClose={onClose} wide>
      <p>Choose a CSV and review the rows before importing. Documents enter the approval queue.</p>
      <a className="sample-link" download="corvale-sample.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(sampleCsv)}`}>Download sample CSV</a>
      <label className="form-field"><span>CSV file</span><input type="file" accept=".csv,text/csv" onChange={(event) => void read(event.currentTarget.files?.[0])} /></label>
      {loading && <p role="status">Reading CSV…</p>}
      {error && <p className="import-error" role="alert">{error}</p>}
      {rows.length > 0 && <>
        <p role="status">{count} ready to import · {rows.length - count} with problems</p>
        <div className="import-preview" role="region" aria-label="CSV preview" tabIndex={0}>
          {rows.map(({ number, fields, issues, document }) => <article className={issues.length ? 'import-error' : ''} key={number}>
            <strong>Row {number} · {fields[0] || 'Missing name'}</strong>
            <span>{[fields[1], document?.type ?? fields[2], fields[3] || 'No expiry entered', fields[4]].filter(Boolean).join(' · ')}</span>
            {issues.length > 0 && <span>{issues.join(' · ')}</span>}
          </article>)}
        </div>
      </>}
      <div className="modal-actions">
        <button className="button button-quiet" onClick={onClose}>Cancel</button>
        <button className="button button-primary" disabled={!count || loading}
          onClick={() => onImport(importRows(crew, rows, actor, new Date().toISOString(), () => crypto.randomUUID()), count)}>
          {count ? `Import ${count} valid ${count === 1 ? 'row' : 'rows'}` : 'Import rows'}
        </button>
      </div>
    </PanelDialog>
  )
}
