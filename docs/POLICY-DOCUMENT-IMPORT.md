# Policy document import: TXT, PDF and DOCX

## Status

Implemented and locally verified in source. **Not deployed; no VPS data or settings
changed.** No OCR service, paid integration, external file host or storage bucket
is required. Original staging CSV failure and broader staging acceptance remain
open. Overall readiness stays approximately **61% (55–65%)**.

## Merchant workflow

Content editor → Policies → choose the policy and language field → select a file.

1. Authenticated private extraction produces **plain text**, not rendered HTML.
2. Text appears in an editable review area; the existing policy field is unchanged.
3. Review wording, language, ordering and completeness; explicitly confirm replacing
   that field. Editing the review clears the confirmation again.
4. **Use reviewed text in this field** replaces only the selected unsaved field and
   focuses it. Cancel/errors leave the current field unchanged.
5. Existing draft save and publish actions remain separate. File selection,
   extraction and applying reviewed text do not save or publish anything.

All four policy types (privacy, terms, shipping, returns) retain their separate
English/Arabic content fields. The dashboard instructions support EN/AR/TR; imported
text is never translated or assigned to another language automatically. Review
controls have no content form names, so a pending review cannot silently submit as
policy content. The existing full-content form/revision validation remains intact.

## Supported formats and limits

| Format | Supported content | Limits |
| --- | --- | --- |
| TXT | Valid UTF-8 plain text | Non-empty, maximum 80 KiB |
| PDF | Text-based PDF, without password protection | Maximum 2 MiB and 20 pages |
| DOCX | Standard UTF-8 OOXML Word content | Maximum 2 MiB; 128 ZIP entries, 4 MiB/member and 8 MiB total expanded archive |

All outputs must be non-empty, at most **20,000 characters**, with no unsupported
control characters. Over-limit text is rejected, never truncated. Legacy Word
`.doc`, macro-enabled/embedded-object DOCX, unsupported encodings, protected PDFs
and image-only/scanned PDFs are not supported. No passwords are accepted or tried.
OCR is not provided. A mixed image/text PDF may yield incomplete text; review every
page against the original.

Formatting, tables, numbering, headers/footers, images, links, tracked edits and
reading order may be lost, omitted or changed. This is a plain-text drafting aid,
not a fidelity-preserving document converter or a legal-policy authoring service.
Mammoth raw-text extraction is used rather than its HTML converter. PDF.js reads
text content only; document JavaScript, attachments and rendered pages are not used.

## Private extraction architecture

- Browser POSTs bytes to same-origin `/api/merchant/policy-documents?format=…`.
- Next BFF requires the merchant session, rejects cross-site browser requests,
  unknown/duplicate options and non-binary uploads, and bounds the body to 2 MiB.
- BFF relays only format/base64 bytes to the fixed authenticated backend endpoint
  `/admin/policy-documents/extract`; merchant credentials never enter browser code.
- Backend framework user authentication plus explicit actor guard runs before
  parser allocation. Canonical base64 and payload keys/length are checked.
- One worker per backend process, no queue; maximum 10 attempts/minute per process.
  This is **in-memory protection**, not a durable distributed quota across replicas.
- Worker has a 10-second deadline and V8 heap limits (192 MiB old/32 MiB young).
  These are not an OS-level sandbox or a complete bound on native/external memory.
  Worker environment contains no inherited backend credentials. Library stdout/
  stderr are discarded; errors return fixed codes rather than document diagnostics.
- DOCX ZIP central/local names, methods, sizes, integrity and expanded bounds are
  checked; the archive is rebuilt from checked entries before parsing. Duplicate/
  traversal names, XML entities/DTDs, invalid XML controls/encoding, macros and
  embedded/active object entries are rejected. No unchecked local records reach
  Mammoth. Ordinary hyperlink text is not turned into an active browser link.
- Worker fetch is disabled. PDF standard fonts/CMaps/WASM resolve from bundled local
  package paths, not user-supplied URLs. There are no remote/OCR/provider requests.
- No uploaded document files are written to disk, added to media storage or saved
  to the database by extraction. Bytes/text exist in request/worker memory. Only
  applying and subsequently saving policy text persists content through the
  existing content-save workflow. Infrastructure access logs may still record
  request metadata; this is not a claim about off-process logging configuration.
- Private/no-store/nosniff responses; BFF extraction-response cap 128 KiB and
  upstream timeout 15 seconds. Upstream text is checked again before returning.

## Dependencies and runtime

Pinned backend packages: **mammoth 1.13.1**, **pdfjs-dist 6.5.438**. Lockfile includes
PDF.js optional native canvas packages; retain the normal frozen-lockfile install
and bundled PDF font/CMap/WASM resources in runtime images. The existing Docker
image retains workspace dependencies. No Docker/VPS build was run in this increment.
Root Node requirement is now **>=22.13 <23**, matching PDF.js. Locally tested on
Node 22.22.3. No server runtime upgrade was performed.

The small existing ZIP integrity/record writer was moved unchanged into a shared
utility for DOCX and XLSX; existing spreadsheet roundtrip/archive tests still pass.

## Verification

- Backend production build: PASS.
- Dashboard production build/type checking: PASS.
- **38 focused tests: PASS** across policy extraction and existing CSV, catalog
  export, tax guidance, checkout quote and refund guards. Policy-specific tests
  use actual isolated workers and synthetic UTF-8 TXT, compressed DOCX and text
  PDF fixtures. Include Unicode, no-text/over-page/over-output, malformed archives,
  invalid UTF-8/XML, active content, concurrency, actor gates and request budget.
- Extended actual Next/Chromium editor regression: PASS. Real BFF → real extraction
  route/worker logic behind a synthetic authenticated adapter. Covers TXT review/
  confirmation in EN/AR/TR; DOCX cancel, PDF editable review/apply, malformed/no-text
  failures without overwriting, private upload limits/anonymous/cross-site gates,
  focus restoration, complete draft submission, existing nine-guide interactions
  and responsive 320/390/768/1440px layout.
- No real merchant authentication, VPS/container-runtime, real merchant Word/PDF
  corpus, live save/publish or legal-policy acceptance is claimed by these checks.
  Protected-PDF refusal follows PDF.js's password-required error path; no encrypted
  fixture/password testing was performed.
