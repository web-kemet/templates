# ZATCA persistence scaffold — NOT a compliant e-invoicing implementation

This module stores draft invoice records only. It is not exposed through public routes or wired to orders. No certificates, signing, QR payload, sequential numbering, fiscal XML, immutable snapshot enforcement, authority clearance/reporting, retries or credit-note linking are implemented yet.

Do not issue legal invoices from this scaffold. Milestone 5 must implement and test the full workflow with merchant onboarding, Saudi tax/legal review and ZATCA sandbox validation before release. Never put signing keys into JSON snapshots or order metadata.
