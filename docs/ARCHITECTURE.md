# Architecture

```mermaid
flowchart LR
  A[Crew send photo or PDF - WhatsApp / email] --> B[Intake automation - n8n, next step]
  B --> C[AI reads document type and expiry date - next step]
  C --> D[Sam's approval queue - confirm or reject]
  D --> E[Clearance checker - status for each event date]
  E --> F[Leanne books only cleared crew]
  E --> G[Chase message for missing or expiring docs]
  G --> A
```

**Built in the demo.** The approval queue reviews manually entered or CSV-imported documents. The clearance checker evaluates approved evidence for the selected event date. The chase tool creates a copyable draft. Data and history are stored in the browser. Leanne’s booking decision and any follow-up happen outside the app.

**Next step.** An n8n intake workflow would collect files from WhatsApp or email. AI would suggest a document type and expiry date for Sam to confirm before the evidence can count.
