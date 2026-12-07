import { useEffect, useMemo, useState } from 'react'
import { formatDate, getClearance, requiresExpiry, roleRequirements } from './clearance'
import { allRoles, demoCrew, editableDocumentTypes } from './demoData'
import type { ClearanceStatus, CrewMember, DocumentType, Reviewer, Role } from './types'
import { reviewers } from './types'
import { reviewEvidence, saveEvidence } from './crewActions'
import { ChasePanel, ImportPanel, PanelDialog, ReviewPanel } from './FeaturePanels'

type View = 'booking' | 'crew' | 'detail' | 'compliance' | 'about'

const STORAGE_KEY = 'corvale-crew-clearance-v1'
const statusLabels: Record<ClearanceStatus, string> = {
  cleared: 'Cleared',
  'expiring-soon': 'Expiring soon',
  'needs-approval': 'Needs approval',
  'not-cleared': 'Not cleared',
}

const todayIso = () => {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

const manchesterHour = new Intl.DateTimeFormat('en-GB', {
  hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/London',
})

const officeGreeting = () => {
  const hour = Number(manchesterHour.format(new Date()))
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

const readStoredCrew = (): CrewMember[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? (JSON.parse(stored) as CrewMember[]) : demoCrew
  } catch {
    return demoCrew
  }
}

const persist = (crew: CrewMember[]) => localStorage.setItem(STORAGE_KEY, JSON.stringify(crew))

const StatusPill = ({ status }: { status: ClearanceStatus }) => (
  <span className={`status-pill status-${status}`}>
    <span aria-hidden="true" />
    {statusLabels[status]}
  </span>
)

const BrandMark = () => (
  <div className="brand-mark" aria-hidden="true">
    <span>C</span>
  </div>
)

const Icon = ({ name }: { name: 'search' | 'bell' }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {name === 'search' ? <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></> :
      <path d="M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8m-8 11a2 2 0 0 0 4 0" />}
  </svg>
)

const initials = (name: string) => name.split(' ').map((part) => part[0]).join('')
type ChangeApproval = (crewId: string, documentId: string, state: 'approved' | 'rejected') => void
const canChase = (status: ClearanceStatus) => status === 'not-cleared' || status === 'expiring-soon'

function App() {
  const [crew, setCrew] = useState<CrewMember[]>(readStoredCrew)
  const [eventDate, setEventDate] = useState(todayIso)
  const [view, setView] = useState<View>('booking')
  const [selectedId, setSelectedId] = useState(crew[0]?.id ?? '')
  const [role, setRole] = useState<Role | 'All roles'>('All roles')
  const [query, setQuery] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [actor, setActor] = useState<Reviewer>(reviewers[0])
  const [review, setReview] = useState<{ crewId: string; documentId: string; decision: 'approved' | 'rejected' } | null>(null)
  const [chasing, setChasing] = useState<CrewMember | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [importNotice, setImportNotice] = useState('')
  const [returnView, setReturnView] = useState<Exclude<View, 'detail'>>('booking')
  const [searchRequest, setSearchRequest] = useState(0)

  useEffect(() => {
    if (searchRequest) document.getElementById('crew-search')?.focus()
  }, [searchRequest])

  const updateCrew = (next: CrewMember[]) => {
    setCrew(next)
    persist(next)
  }

  const resetDemo = () => {
    updateCrew(demoCrew)
    setEventDate(todayIso())
    setRole('All roles')
    setQuery('')
    setImportNotice('')
    setActor(reviewers[0])
    setView('booking')
  }

  const openCrew = (id: string) => {
    if (view !== 'detail') setReturnView(view)
    setSelectedId(id)
    setView('detail')
  }

  const actionContext = () => ({ actor, timestamp: new Date().toISOString(), id: crypto.randomUUID() })
  const confirmReview = (note: string) => {
    if (!review) return
    const context = actionContext()
    updateCrew(crew.map((person) => person.id === review.crewId
      ? reviewEvidence(person, review.documentId, review.decision, context, note) : person))
    setReview(null)
  }

  const addDocument = (type: DocumentType, expiryDate: string | null, note: string) => {
    const context = actionContext()
    updateCrew(crew.map((person) => person.id === selectedId ? saveEvidence(person, {
      id: crypto.randomUUID(), type, expiryDate, approvalState: 'pending', updatedAt: context.timestamp,
    }, context, note) : person))
    setEditorOpen(false)
  }

  const changeApproval: ChangeApproval = (crewId, documentId, decision) => setReview({ crewId, documentId, decision })
  const reviewPerson = crew.find((person) => person.id === review?.crewId)
  const reviewDocument = reviewPerson?.documents.find((document) => document.id === review?.documentId)
  const activeDate = eventDate || todayIso()
  const selected = crew.find((person) => person.id === selectedId) ?? crew[0]
  const navItems: { id: View; label: string }[] = [
    { id: 'booking', label: 'Bookings' },
    { id: 'compliance', label: 'Compliance' },
    { id: 'crew', label: 'Crew' },
    { id: 'about', label: 'About' },
  ]

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand" onClick={() => setView('booking')} aria-label="Corvale Crew Clearance home">
            <BrandMark />
            <span>
              <strong>Corvale</strong>
            </span>
          </button>
          <nav className="nav-tabs" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              aria-current={(view === item.id || (view === 'detail' && item.id === 'crew')) ? 'page' : undefined}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
          </nav>
          <div className="header-meta">
            <label className="date-field">
              <span>Event date</span>
              <input type="date" aria-label="Event date" value={eventDate}
                onChange={(event) => setEventDate(event.currentTarget.value)}
                onInput={(event) => setEventDate(event.currentTarget.value)}
                onBlur={() => { if (!eventDate) setEventDate(todayIso()) }} />
            </label>
            <button className="icon-button" aria-label="Search crew" onClick={() => {
              if (view !== 'booking' && view !== 'crew') setView('crew')
              setSearchRequest((current) => current + 1)
            }}><Icon name="search" /></button>
            <button className="icon-button" aria-label="Compliance notifications" onClick={() => setView('compliance')}><Icon name="bell" /></button>
            <select className="reviewer-select" aria-label="Acting reviewer" value={actor} onChange={(event) => setActor(event.currentTarget.value as Reviewer)}>
              {reviewers.map((reviewer) => <option key={reviewer}>{reviewer}</option>)}
            </select>
          </div>
        </div>
      </header>

      <main>
        {(view === 'booking' || view === 'crew') && (
          <BookingView
            crew={crew}
            eventDate={activeDate}
            directory={view === 'crew'}
            actor={actor}
            changeApproval={changeApproval}
            openCompliance={() => setView('compliance')}
            role={role}
            setRole={setRole}
            query={query}
            setQuery={setQuery}
            openCrew={openCrew}
            onImport={() => { setImportNotice(''); setImportOpen(true) }}
            importNotice={importNotice}
          />
        )}
        {view === 'detail' && selected && (
          <CrewDetail
            person={selected}
            eventDate={activeDate}
            onBack={() => setView(returnView)}
            backLabel={navItems.find((item) => item.id === returnView)?.label ?? 'Bookings'}
            onAdd={() => setEditorOpen(true)}
            onChase={() => setChasing(selected)}
          />
        )}
        {view === 'compliance' && (
          <ComplianceQueue crew={crew} changeApproval={changeApproval} openCrew={openCrew} eventDate={activeDate} onChase={setChasing} />
        )}
        {view === 'about' && <About />}
      </main>
      <footer className="app-footer"><span>Corvale Event Crew · Manchester office</span><button className="button button-quiet" onClick={resetDemo}>Reset demo data</button></footer>

      {editorOpen && selected && (
        <DocumentEditor person={selected} onClose={() => setEditorOpen(false)} onSave={addDocument} />
      )}
      {review && reviewPerson && reviewDocument && <ReviewPanel name={reviewPerson.name} type={reviewDocument.type}
        decision={review.decision} onClose={() => setReview(null)} onConfirm={confirmReview} />}
      {chasing && <ChasePanel person={chasing} eventDate={activeDate} actor={actor} onClose={() => setChasing(null)} />}
      {importOpen && <ImportPanel crew={crew} actor={actor} onClose={() => setImportOpen(false)}
        onImport={(next, count) => {
          updateCrew(next)
          setImportOpen(false)
          setRole('All roles')
          setQuery('')
          setImportNotice(`Imported ${count} ${count === 1 ? 'document' : 'documents'} for approval.`)
        }} />}
    </div>
  )
}

interface BookingProps {
  actor: Reviewer
  crew: CrewMember[]
  eventDate: string
  directory: boolean
  changeApproval: ChangeApproval
  openCompliance: () => void
  role: Role | 'All roles'
  setRole: (value: Role | 'All roles') => void
  query: string
  setQuery: (value: string) => void
  openCrew: (id: string) => void
  onImport: () => void
  importNotice: string
}

function BookingView({ crew, eventDate, directory, actor, changeApproval, openCompliance, role, setRole, query, setQuery, openCrew, onImport, importNotice }: BookingProps) {
  const [greeting, setGreeting] = useState(officeGreeting)
  useEffect(() => {
    const timer = window.setInterval(() => setGreeting(officeGreeting()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const rows = useMemo(
    () =>
      crew
        .filter((person) => role === 'All roles' || person.role === role)
        .filter((person) => person.name.toLowerCase().includes(query.trim().toLowerCase()))
        .map((person) => ({ person, clearance: getClearance(person, eventDate) })),
    [crew, eventDate, role, query],
  )
  const counts = Object.fromEntries(
    (Object.keys(statusLabels) as ClearanceStatus[]).map((status) => [status, rows.filter((row) => row.clearance.status === status).length]),
  ) as Record<ClearanceStatus, number>

  return (
    <div className="page booking-page">
      <div className="page-heading greeting">
        <h1>{directory ? 'Crew directory' : <>{greeting}, <span>{actor}</span></>}</h1>
        <span className="demo-badge">Demo data</span>
        {directory && <button className="button button-primary import-trigger" onClick={onImport}>Import spreadsheet</button>}
      </div>
      {directory && importNotice && <p className="import-notice" role="status">{importNotice}</p>}

      {!directory && <section className="summary-grid" aria-label="Clearance summary">
        {(Object.keys(statusLabels) as ClearanceStatus[]).map((status) => (
          <article className={`summary-card summary-${status}`} key={status}>
            <div>
              <strong>{counts[status]}</strong>
              <p>{statusLabels[status]}</p>
            </div>
            <span className="stat-indicator" aria-hidden="true"><span /></span>
          </article>
        ))}
      </section>}

      <div className={directory ? undefined : 'dashboard-grid'}>
      <section className="panel crew-panel">
        <div className="toolbar">
          <div className="table-heading"><h2>Crew for {formatDate(eventDate)}</h2><span className="result-count">{rows.length} {rows.length === 1 ? 'person' : 'people'}</span></div>
          <label className="search-field">
            <span className="sr-only">Search by name</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
            <input id="crew-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search crew" />
          </label>
          <label className="select-field">
            <span className="sr-only">Filter by role</span>
            <select value={role} onChange={(event) => setRole(event.target.value as Role | 'All roles')}>
              <option>All roles</option>
              {allRoles.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>

        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Reason</th><th><span className="sr-only">Open</span></th></tr></thead>
            <tbody>
              {rows.map(({ person, clearance }) => (
                <tr key={person.id} onClick={() => openCrew(person.id)}>
                  <td><div className="person-name"><span className="person-avatar" aria-hidden="true">{initials(person.name)}</span><strong>{person.name}</strong></div></td>
                  <td>{person.role}</td>
                  <td><StatusPill status={clearance.status} /></td>
                  <td className="reason-cell">{clearance.shortReason}</td>
                  <td><button className="row-button" onClick={(event) => { event.stopPropagation(); openCrew(person.id) }} aria-label={`Open ${person.name}`}>›</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <div className="empty-state"><strong>No crew found</strong><p>Try a different name or role.</p></div>}
        </div>
      </section>
      {!directory && <aside aria-label="Compliance overview"><QueuePanels crew={crew} openCrew={openCrew} changeApproval={changeApproval} openCompliance={openCompliance} /></aside>}
      </div>
    </div>
  )
}

function CrewDetail({ person, eventDate, onBack, onAdd, onChase, backLabel }: {
  person: CrewMember; eventDate: string; onBack: () => void; onAdd: () => void; onChase: () => void; backLabel: string
}) {
  const clearance = getClearance(person, eventDate)
  return (
    <div className="page detail-page">
      <button className="back-link" onClick={onBack}>Back to {backLabel}</button>
      <div className="detail-heading">
        <div className="avatar" aria-hidden="true">{initials(person.name)}</div>
        <div className="detail-identity">
          <p className="eyebrow">Crew detail</p>
          <h1>{person.name}</h1>
          <p>{person.role}{person.phone && <> <span>·</span> {person.phone}</>}</p>
        </div>
        <StatusPill status={clearance.status} />
      </div>

      <section className={`clearance-banner banner-${clearance.status}`}>
        <div>
          <span className="banner-icon">{clearance.status === 'cleared' ? '✓' : clearance.status === 'not-cleared' ? '!' : 'i'}</span>
          <div>
            <h2>{statusLabels[clearance.status]} for {formatDate(eventDate)}</h2>
            {clearance.reasons.map((reason) => <p key={reason}>{reason}</p>)}
          </div>
          {canChase(clearance.status) && <button className="button button-quiet banner-chase" onClick={onChase}>Chase</button>}
        </div>
      </section>
      <div className="section-heading">
        <div><h2>Required documents</h2><p>Checked against the selected event date.</p></div>
        <button className="button button-primary" onClick={onAdd}>Add or update document</button>
      </div>
      <section className="document-grid">
        {clearance.checks.map((check) => (
          <article className="document-card" key={check.label}>
            <div className="document-card-top">
              <div className="document-icon">▤</div>
              <span className={`mini-state mini-${check.outcome}`}>{check.outcome.replace('-', ' ')}</span>
            </div>
            <p className="document-label">{check.label}</p>
            <h3>{check.document?.type ?? 'No document recorded'}</h3>
            <dl>
              <div><dt>Expiry</dt><dd>{check.document ? (!requiresExpiry(check.document.type) ? 'No expiry for clearance' : check.document.expiryDate ? formatDate(check.document.expiryDate) : 'Not recorded') : '—'}</dd></div>
              <div><dt>Approval</dt><dd>{check.document ? check.document.approvalState : 'Missing'}</dd></div>
            </dl>
            <p className="document-reason">{check.reason}</p>
          </article>
        ))}
      </section>
      <section className="panel history-panel" aria-labelledby="history-title">
        <h2 id="history-title">History</h2>
        {person.history?.length ? <ol className="history-list">
          {[...person.history].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).map((entry) => <li key={entry.id}>
            <strong>{entry.action} · {entry.documentType}</strong>
            <div>{entry.actor} · <time dateTime={entry.timestamp}>{new Intl.DateTimeFormat('en-GB', {
              dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London',
            }).format(new Date(entry.timestamp))} UK time</time></div>
            {entry.note && <p>{entry.note}</p>}
          </li>)}
        </ol> : <p>No document activity recorded yet.</p>}
      </section>
    </div>
  )
}

interface QueueProps {
  crew: CrewMember[]
  changeApproval: ChangeApproval
  openCrew: (id: string) => void
  openCompliance?: () => void
}

function ComplianceQueue({ eventDate, onChase, ...props }: QueueProps & { eventDate: string; onChase: (person: CrewMember) => void }) {
  const followUps = props.crew.map((person) => ({ person, clearance: getClearance(person, eventDate) }))
    .filter(({ clearance }) => canChase(clearance.status))
  return (
    <div className="page">
      <div className="page-heading">
        <h1>Compliance queue</h1>
        <p>Approve new evidence and see which renewals need attention.</p>
      </div>
      <QueuePanels {...props} />
      <section className="panel follow-ups">
        <div className="panel-heading"><div><h2>Crew to chase</h2><p>Clearance for {formatDate(eventDate)}</p></div><span className="count-badge">{followUps.length}</span></div>
        {followUps.map(({ person, clearance }) => <article className="follow-up" key={person.id}>
          <button className="queue-person" onClick={() => props.openCrew(person.id)}><strong>{person.name}</strong><span>{clearance.shortReason}</span></button>
          <StatusPill status={clearance.status} />
          <button className="button button-quiet" aria-label={`Chase ${person.name}`} onClick={() => onChase(person)}>Chase</button>
        </article>)}
        {!followUps.length && <div className="empty-state compact">No crew to chase for this event date.</div>}
      </section>
    </div>
  )
}

function QueuePanels({ crew, changeApproval, openCrew, openCompliance }: QueueProps) {
  const pending = crew.flatMap((person) => person.documents.filter((document) => document.approvalState === 'pending').map((document) => ({ person, document })))
  const today = todayIso()
  const horizon = new Date(`${today}T00:00:00Z`)
  horizon.setUTCDate(horizon.getUTCDate() + 30)
  const horizonIso = horizon.toISOString().slice(0, 10)
  const expiring = crew
    .flatMap((person) => person.documents.filter((document) => requiresExpiry(document.type) && document.approvalState !== 'rejected' && document.expiryDate && document.expiryDate >= today && document.expiryDate <= horizonIso).map((document) => ({ person, document })))
    .sort((a, b) => (a.document.expiryDate ?? '').localeCompare(b.document.expiryDate ?? ''))

  return (
      <div className={openCompliance ? 'queue-layout queue-preview' : 'queue-layout'}>
        <section className="panel queue-panel">
          <div className="panel-heading"><h2>{openCompliance ? "Sam’s approval queue" : 'Pending approval'}</h2><span className="count-badge">{pending.length}</span></div>
          <div className="queue-list">
            {(openCompliance ? pending.slice(0, 3) : pending).map(({ person, document }) => (
              <article className="queue-item" key={document.id}>
                <button className="queue-person" onClick={() => openCrew(person.id)}>{openCompliance && <span className="person-avatar" aria-hidden="true">{initials(person.name)}</span>}<strong>{person.name}</strong>{!openCompliance && <span>{person.role}</span>}</button>
                <div className="queue-document"><strong>{document.type}</strong><span>{document.expiryDate ? `Expires ${formatDate(document.expiryDate)}` : 'No expiry'}</span></div>
                <div className="queue-actions">
                  <button className="button button-approve" onClick={() => changeApproval(person.id, document.id, 'approved')}>Approve</button>
                  <button className="button button-reject" onClick={() => changeApproval(person.id, document.id, 'rejected')}>Reject</button>
                </div>
              </article>
            ))}
            {!pending.length && <div className="empty-state compact"><strong>Queue clear</strong><p>There are no documents waiting for approval.</p></div>}
            {openCompliance && pending.length > 3 && <button className="queue-more" onClick={openCompliance}>View all approvals</button>}
          </div>
        </section>
        <section className="panel queue-panel expiry-panel">
          <div className="panel-heading"><div><h2>Expiring in 30 days</h2>{!openCompliance && <p>From today, {formatDate(today)}.</p>}</div><span className="count-badge amber">{expiring.length}</span></div>
          <div className="queue-list">
            {(openCompliance ? expiring.slice(0, 3) : expiring).map(({ person, document }) => (
              <article className="expiry-item" key={`${person.id}-${document.id}`}>
                <div className="expiry-date"><strong>{new Date(`${document.expiryDate}T00:00:00Z`).getUTCDate()}</strong><span>{new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(new Date(`${document.expiryDate}T00:00:00Z`))}</span></div>
                <button onClick={() => openCrew(person.id)}><strong>{person.name}</strong><span>{document.type}</span></button>
              </article>
            ))}
            {!expiring.length && <div className="empty-state compact"><strong>No imminent expiries</strong><p>Nothing expires in the next 30 days.</p></div>}
            {openCompliance && expiring.length > 3 && <button className="queue-more" onClick={openCompliance}>View all expiries</button>}
          </div>
        </section>
      </div>
  )
}

function DocumentEditor({ person, onClose, onSave }: { person: CrewMember; onClose: () => void; onSave: (type: DocumentType, expiryDate: string | null, note: string) => void }) {
  const [type, setType] = useState<DocumentType>('Public liability insurance')
  const [expiry, setExpiry] = useState('')
  const [note, setNote] = useState('')
  const passports = type.endsWith('passport')
  const [noExpiry, setNoExpiry] = useState(false)
  const canSave = passports ? noExpiry || Boolean(expiry) : Boolean(expiry)
  return (
    <PanelDialog title="Add or update document" onClose={onClose}>
        <p className="modal-note">The document for {person.name} will be pending until approved.</p>
        <label className="form-field"><span>Document type</span><select value={type} onChange={(event) => { setType(event.target.value as DocumentType); setNoExpiry(false); setExpiry('') }}>{[...editableDocumentTypes, 'British or Irish passport'].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="form-field"><span>Expiry date</span><input type="date" value={expiry} disabled={noExpiry} onChange={(event) => setExpiry(event.currentTarget.value)} onInput={(event) => setExpiry(event.currentTarget.value)} /></label>
        {passports && <label className="checkbox-field"><input type="checkbox" checked={noExpiry} onChange={(event) => setNoExpiry(event.target.checked)} /><span>No expiry for clearance purposes</span></label>}
        <label className="form-field"><span>Note (optional)</span><textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} /></label>
        <div className="modal-actions"><button className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={!canSave} onClick={() => onSave(type, noExpiry ? null : expiry, note)}>Save as pending</button></div>
    </PanelDialog>
  )
}

function WorkflowDiagram() {
  const steps = [
    { title: 'Crew send a photo or PDF', detail: 'WhatsApp or email', stage: 'Outside the app' },
    { title: 'Intake automation', detail: 'n8n collects the evidence', stage: 'Next step' },
    { title: 'AI reads the document', detail: 'Suggests type and expiry date', stage: 'Next step' },
    { title: 'Sam reviews the evidence', detail: 'Approval queue', stage: 'Built in this demo' },
    { title: 'Check clearance', detail: 'Status for each event date', stage: 'Built in this demo' },
  ]
  return (
    <figure className="panel about-card workflow-diagram">
      <figcaption><h2>From evidence to clearance</h2></figcaption>
      <ol className="workflow-steps">
        {steps.map(({ title, detail, stage }) => <li key={title} data-stage={stage}>
          <span>{stage}</span><strong>{title}</strong><small>{detail}</small>
        </li>)}
      </ol>
      <ul className="workflow-outcomes" aria-label="Two outcomes from the clearance check">
        <li><span>Outside the app</span><strong>Leanne books cleared crew</strong></li>
        <li data-stage="Built in this demo"><span>Built in this demo</span><strong>Draft a chase message</strong><small>For missing or expiring documents. Crew can then send fresh evidence.</small></li>
      </ul>
    </figure>
  )
}

function About() {
  return (
    <div className="page about-page">
      <div className="page-heading"><p className="eyebrow">About this demo</p><h1>Clear decisions, based on the event date</h1><p>Corvale Crew Clearance brings document status and role requirements into one booking check.</p></div>
      <p className="assessment-note">Corvale Event Crew and its 20 crew records are fictional demo data created for this assessment, and the role-ticket mapping is an assumed rule set.</p>
      <section className="about-hero panel"><div><span className="about-icon">✓</span><div><h2>How clearance works</h2><p>A document counts only when it is approved and valid on the event date. Expiring on the event day is valid. Missing, rejected, expired, or undated evidence never passes by guesswork.</p></div></div></section>
      <div className="about-grid">
        <section className="panel about-card"><p className="eyebrow">Core rules</p><h2>Everyone needs</h2><ul><li><strong>Right to work check</strong><span>British or Irish passports have no expiry for this purpose. Time-limited visas must be valid on the event date.</span></li><li><strong>Public liability insurance</strong><span>Approved, with an expiry on or after the event date.</span></li></ul><h3>Status order</h3><p>Not cleared takes priority, followed by Needs approval. Otherwise, anything expiring within 30 days after the event is Expiring soon; all other complete records are Cleared.</p></section>
        <section className="panel about-card"><p className="eyebrow">Assumptions</p><h2>Role ticket mapping</h2><dl className="role-map">{Object.entries(roleRequirements).map(([mappedRole, documents]) => <div key={mappedRole}><dt>{mappedRole}</dt><dd>{documents.join(' + ')}</dd></div>)}</dl></section>
      </div>
      <WorkflowDiagram />
      <section className="next-section"><p className="eyebrow">What I’d build next</p><h2>A quicker route from evidence to approval</h2><div className="next-grid"><article><h3>Document pre-fill</h3><p>AI reads uploaded photos and PDFs to suggest document types and expiry dates for Sam to confirm.</p></article><article><h3>Shared intake</h3><p>Bring evidence received by WhatsApp and email into one traceable compliance inbox.</p></article><article><h3>Renewal reminders</h3><p>Automatically prompt crew before a required document expires, with a secure update link.</p></article></div></section>
      <section className="panel about-card about-workflows">
        <h2>Compliance tools</h2>
        <ul>
          <li><strong>Chase drafts</strong><span>Copy WhatsApp or email wording for crew with clearance issues on the selected event date. You decide where to paste the draft.</span></li>
          <li><strong>Approval history</strong><span>Choose Sam or Leanne in the header. Each document change records who acted and when, with a reason required for rejection.</span></li>
          <li><strong>CSV import</strong><span>Download a sample from Crew, preview any problem rows, and import valid documents for approval. Imports and history are stored in this browser.</span></li>
        </ul>
      </section>
    </div>
  )
}

export default App
