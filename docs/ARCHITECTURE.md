# Architecture

```mermaid
flowchart TD
  A["Crew send a photo or PDF via WhatsApp or email"] --> B["n8n intake (next step)"]
  B --> C["AI reads type and expiry (next step)"]
  C --> D["Sam's approval queue: confirm or reject"]
  D --> E["Check clearance for the event date"]
  E --> F["Leanne books cleared crew"]
  E --> G["Chase missing or expiring docs"]
  G --> A
```

**Built in the demo.** The approval queue reviews manually entered or CSV-imported documents. The clearance checker evaluates approved evidence for the selected event date. The chase tool creates a copyable draft. Data and history are stored in the browser. Leanne’s booking decision and any follow-up happen outside the app.

**Next step.** An n8n intake workflow would collect files from WhatsApp or email. AI would suggest a document type and expiry date for Sam to confirm before the evidence can count.
