# WiFi Bill Collection & ISP Customer Management App — Implementation Plan

## 1. Project Overview

Build a responsive web application for a Bangladeshi local ISP/WiFi provider to manage customers, WiFi IDs, monthly bills, collections, staff access, and business reports.

**Primary goals**
- Quickly add a customer and assign a unique WiFi ID.
- Track monthly billing, due amounts, payment history, and overdue customers.
- Let authorized staff call customers or message them on WhatsApp directly from customer lists.
- Support multiple admin/staff accounts with role- and permission-based access.
- Provide practical filters, exports, dashboards, and audit trails.
- Work well on mobile phones and desktop, with Bangla/English-friendly data entry.

## 2. Suggested Technology

- **Frontend:** Next.js App Router, TypeScript, Tailwind CSS
- **UI components:** shadcn/ui or another accessible component library
- **Backend:** Next.js Route Handlers / Server Actions (keep business logic in service modules)
- **Database:** MongoDB Atlas or self-hosted MongoDB
- **ODM:** Mongoose
- **Authentication:** Auth.js or a secure credentials-based auth implementation
- **Validation:** Zod
- **Forms:** React Hook Form + Zod
- **Tables & filters:** TanStack Table
- **Charts:** Recharts
- **File/export:** CSV first; PDF/Excel as later enhancements
- **Deployment:** Vercel or another Node-compatible host; MongoDB Atlas
- **Logging/monitoring:** structured server logs and error monitoring

Keep database access, billing rules, authorization, and report calculations on the server. Do not trust totals, roles, or payment values submitted by the browser.

## 3. Core User Roles & Permissions

Use **permissions**, not just hard-coded role checks. Roles are bundles of permissions, and each user can be assigned one or more roles.

### Suggested roles

| Role | Typical access |
|---|---|
| Super Admin | Full access, settings, user/role management, all reports |
| Admin / Manager | Customer, billing, collection, staff and reports; selected settings |
| Collector | Customer lookup, record payments, view assigned areas/customers, call/message |
| Support Staff | Customer details, service status, support notes, call/message; no payment editing unless granted |
| Accountant / Report Viewer | Billing and payment reports, exports; read-only |
| Custom Role | Admin chooses exact permissions |

### Permission examples

- `customers.view`, `customers.create`, `customers.update`, `customers.archive`
- `customers.assign_wifi_id`, `customers.change_wifi_id`
- `billing.view`, `billing.generate`, `billing.adjust`
- `payments.view`, `payments.create`, `payments.reverse`
- `reports.view`, `reports.export`
- `users.view`, `users.create`, `users.update`, `users.disable`
- `roles.view`, `roles.manage`
- `settings.manage`, `audit.view`

**Important controls**
- Check permission on every server action/API endpoint, not only by hiding UI buttons.
- Prevent a user from granting permissions they do not possess.
- Record who created/edited a customer, bill, payment, or role.
- Avoid deleting financial records; use reversal/void entries with a reason.
- Consider restricting collectors to assigned zones or customer groups.

## 4. Main Modules & Screens

### A. Authentication & Dashboard
- Login, logout, password reset/change
- Optional two-factor authentication for privileged accounts
- Dashboard cards:
  - Active customers
  - Current month bill total
  - Collected this month
  - Outstanding balance
  - Overdue customer count
  - New customers this month
- Charts for collection by day/month and due aging
- Quick actions: Add Customer, Record Payment, View Due Customers

### B. Customer Management
Customer list with pagination, sorting, search, filters, and saved filter presets.

**Customer create/edit form**
- Full name
- Mobile number (required; normalize to Bangladesh format)
- Alternate phone (optional)
- Address / house / road / area
- Zone / coverage area
- WiFi ID (admin enters or system suggests next available ID; admin confirms)
- Package / speed plan
- Monthly bill amount
- Connection date
- Billing start date
- Billing cycle / due day
- Connection status: Active, Suspended, Disconnected, Pending
- Installation fee / deposit (optional)
- Notes
- Assigned collector/staff (optional)
- Optional NID reference: avoid storing full NID unless truly required; if needed, protect it and restrict access

**Customer list columns**
- WiFi ID
- Name
- Phone
- Area
- Package
- Monthly charge
- Current due
- Last payment date
- Status
- Assigned collector
- Quick actions: Details, Edit, Call, WhatsApp, Record Payment

**Customer details page**
- Contact and connection details
- Current balance and billing status
- Bill history
- Payment history and receipts
- Notes / contact log
- Change history
- Suspend/reactivate controls (permission-gated)

**WiFi ID rules**
- Must be unique within the ISP account.
- Use a unique MongoDB index.
- Allow manual entry and optional auto-suggestion.
- If an ID changes, keep the old ID in a history record and log who changed it.
- Never reuse an ID silently after a customer is disconnected.

### C. Call & WhatsApp Actions

**Call button**
- On mobile browsers, use a `tel:` link such as `tel:+8801XXXXXXXXX` to open the device dialer.
- On desktop, behavior depends on installed calling apps; the browser cannot guarantee a call will start.
- Optional: click opens a small call pad/modal with the number, copy button, and “Call” action.
- Log call attempt optionally: timestamp, staff user, outcome (answered/no answer/busy), and short note.
- This is a click-to-call feature, not a built-in VoIP calling system. VoIP integration would be a separate project.

**WhatsApp button**
- Use WhatsApp Click to Chat: `https://wa.me/<international-number>`
- Normalize Bangladeshi numbers to country code `880`, removing spaces, dashes, and the leading local `0` as appropriate.
- Open a prefilled message template, for example: “Assalamu Alaikum {name}, your WiFi bill of {amount} BDT is due. Please contact us if you have already paid.”
- Let staff edit the message before opening WhatsApp.
- Do not claim a message was sent just because WhatsApp opened. Track “message link opened” separately from confirmed delivery.
- Keep templates configurable in Bangla and English.

### D. Billing & Bill Generation
- Monthly recurring bill generation for active customers
- Bill fields: customer, WiFi ID snapshot, billing period, issue date, due date, base charge, discount, late fee, adjustment, total, paid amount, balance, status
- Statuses: Draft, Unpaid, Partially Paid, Paid, Overdue, Void
- Support prorated first-month billing as a configurable option
- Optional setup/installment charges
- Configurable grace period and late-fee policy; default late fees should be off until business rules are confirmed
- Prevent duplicate bills for the same customer and billing period
- Preview bill run before generating; show count and total, then require confirmation
- Bill generation should be idempotent so retrying does not create duplicates

### E. Payment & Collection
- Record full or partial payments
- Payment methods: Cash, bKash, Nagad, Rocket, Bank Transfer, Other
- Payment reference / transaction ID (optional)
- Payment date/time, received by, amount, note
- Automatically allocate payment to oldest due bill by default; allow authorized manual allocation
- Generate printable/downloadable receipt with receipt number
- Customer balance updates from bill/payment records, with reconciliation checks
- Payment reversal/void requires permission, reason, and audit record
- Daily collection closing: collector’s total, payment count, cash expected, discrepancy notes

### F. Due & Follow-up Management
- Due list and overdue list
- Aging buckets: not due, 1–7 days, 8–30 days, 31–60 days, 60+ days
- Filters by area, collector, package, status, due date, balance range
- Follow-up status: Not Contacted, Contacted, Promise to Pay, Dispute, No Response
- Next follow-up date and staff note
- Bulk WhatsApp link generation/opening for selected customers (avoid spam; require staff action and sensible rate limits)
- Optional configurable suspension workflow with warnings and manager approval

### G. Reports & Filters
All reports should support date range, area/zone, collector, customer status, package, and export permission.

**Essential reports**
- Monthly billing summary
- Daily / monthly collection report
- Outstanding due report
- Overdue aging report
- Customer ledger (all bills and payments)
- Collector-wise collection
- Area-wise due and collection
- New connections and disconnected customers
- Payment method breakdown
- Discounts, adjustments, reversals
- Active vs suspended customer report
- Cash closing / collector reconciliation

**Report usability**
- Search by WiFi ID, customer name, or phone
- Date presets: Today, This Week, This Month, Previous Month, Custom
- Clear filters and show active filter chips
- CSV export for MVP; Excel/PDF later
- Report totals should be computed server-side and reconcile with ledger entries

### H. Admin & Settings
- User accounts, roles, permission matrix
- Assign collectors to areas/customers
- Packages and monthly rates
- Areas/zones
- Bill generation settings, due day, grace period
- Message templates
- Receipt numbering and business information
- Audit log
- Import customers from CSV with preview, validation, and duplicate detection
- Backup/export guidance and restore testing

## 5. MongoDB Data Model

Use Mongoose schemas with timestamps, validation, indexes, and references.

### `users`
- `name`, `email` or `username`, `phone`
- `passwordHash` (never plaintext)
- `roleIds[]` or assigned role reference
- `permissionsOverrides` (optional; prefer role bundles)
- `assignedAreaIds[]`
- `isActive`, `lastLoginAt`
- `createdAt`, `updatedAt`

### `roles`
- `name`, `description`
- `permissions[]`
- `isSystemRole`
- `createdAt`, `updatedAt`

### `customers`
- `wifiId` (unique)
- `name`, `phone`, `alternatePhone`
- `address`, `areaId`
- `packageId`, `monthlyCharge`
- `connectionDate`, `billingStartDate`, `dueDay`
- `status`, `assignedCollectorId`
- `notes`
- `createdBy`, `updatedBy`
- `createdAt`, `updatedAt`, `archivedAt`

### `packages`
- `name`, `speedLabel`, `monthlyPrice`
- `isActive`, optional description

### `areas`
- `name`, `code`, `isActive`

### `bills`
- `customerId`
- `wifiIdSnapshot`, `customerNameSnapshot`
- `period` (e.g. `2026-12`)
- `issueDate`, `dueDate`
- `baseAmount`, `discountAmount`, `lateFee`, `adjustmentAmount`, `totalAmount`
- `paidAmount`, `balance`
- `status`
- `createdBy`, `voidedBy`, `voidReason`
- Unique compound index: `{ customerId: 1, period: 1 }` for non-void generated bills, or use a generation key/transaction strategy that prevents duplicates

### `payments`
- `receiptNo` (unique)
- `customerId`
- `amount`, `method`, `reference`
- `paidAt`, `receivedBy`
- `note`, `status` (Posted/Reversed)
- `reversalReason`, `reversedBy`
- `createdAt`

### `paymentAllocations`
- `paymentId`, `billId`, `amount`
- Useful for partial payments, split allocations, and ledger accuracy

### `customerContacts`
- `customerId`, `type` (Call/WhatsApp/Visit/Other)
- `outcome`, `note`, `followUpAt`
- `performedBy`, `createdAt`

### `wifiIdHistory`
- `customerId`, `oldWifiId`, `newWifiId`
- `reason`, `changedBy`, `changedAt`

### `auditLogs`
- `actorUserId`, `action`, `entityType`, `entityId`
- `before` / `after` snapshots or carefully selected changed fields
- `ip` and user agent when appropriate
- `createdAt`
- Avoid logging passwords, auth tokens, or unnecessary sensitive data

**Indexes to plan**
- Unique `customers.wifiId`
- Customer search indexes for normalized phone and name (MongoDB text search or Atlas Search)
- `bills.customerId + period`, `bills.status + dueDate`, `bills.period`
- `payments.customerId + paidAt`, `payments.receiptNo`
- `customers.areaId + status`, `customers.assignedCollectorId + status`
- `auditLogs.entityType + entityId + createdAt`

## 6. Application Architecture

Suggested structure:

```text
src/
  app/
    (auth)/login/
    dashboard/
    customers/
      page.tsx
      new/page.tsx
      [id]/page.tsx
      [id]/edit/page.tsx
    billing/
    payments/
    due/
    reports/
    users/
    roles/
    settings/
    api/
  components/
    customers/
    billing/
    payments/
    reports/
    layout/
    ui/
  lib/
    auth/
    db/
    permissions/
    validation/
    phone/
    exports/
  models/
    User.ts
    Role.ts
    Customer.ts
    Bill.ts
    Payment.ts
    PaymentAllocation.ts
    Package.ts
    Area.ts
    AuditLog.ts
  services/
    customer.service.ts
    billing.service.ts
    payment.service.ts
    report.service.ts
  actions/
  types/
```

**Request flow**
1. User submits a form.
2. Validate payload with Zod on the server.
3. Authenticate user and verify permission.
4. Run business logic in a service.
5. Persist changes with MongoDB; use transactions where supported and needed.
6. Write audit event.
7. Return a safe response and refresh relevant UI.

For payment posting, bill allocation and balance updates must be atomic or safely recoverable. MongoDB transactions require a replica set; Atlas supports this. If using a standalone MongoDB server, design a ledger-first approach and reconciliation job instead of assuming transactions exist.

## 7. UI/UX Guidelines
- Responsive sidebar/navigation with clear module names
- Mobile-friendly customer list cards or horizontally scrollable tables
- Keep “Add Customer” and “Record Payment” visible as primary actions
- WiFi ID prominent in list and customer detail
- Use BDT (৳) formatting and Bangladesh phone validation
- Bangla and English labels can be supported with a translation layer
- Confirmation dialog for bill generation, payment reversal, suspension, and bulk actions
- Loading, empty, validation, and error states for every major screen
- Keyboard-friendly forms and accessible labels
- Use server pagination and filtering for large customer lists; do not load all customers into the browser

## 8. Security, Privacy & Reliability
- Hash passwords with Argon2id or bcrypt using a strong configuration
- Secure sessions, CSRF protections where applicable, rate-limit login and sensitive endpoints
- Validate and normalize all inputs
- Enforce permission checks server-side
- Protect exports and customer data from unauthorized access
- Use HTTPS, secure cookies, environment variables, and least-privilege database credentials
- Never expose MongoDB credentials or secrets in client bundles
- Audit sensitive actions and keep a retention policy
- Avoid collecting NID or other highly sensitive information unless necessary
- Backups, restore drills, and documented recovery procedure
- Use soft archive for customers; preserve billing/payment history
- Add automated reconciliation for bill totals, payment allocations, and balances

## 9. Additional High-Value Features

### MVP-plus
- SMS/WhatsApp message templates for bill reminders
- Customer ledger and printable receipts
- CSV customer import with validation
- Collector assignment and area-based access
- Follow-up reminders and promise-to-pay tracking
- Customer duplicate detection by phone/address
- Daily collection closing
- Audit log and data export
- Bangla interface and receipt templates

### Later enhancements
- Customer self-service portal: view bill, payment history, and support contact
- Online payment integration with bKash/Nagad/payment gateway (requires merchant account and provider API approval)
- SMS provider integration for customers without WhatsApp
- WhatsApp Business Platform integration for automated, compliant messaging (separate from wa.me links)
- Scheduled bill generation and reminder jobs
- Router/PPPoE/RADIUS integration for service status or controlled suspension (only if ISP infrastructure supports it)
- Ticketing for connection problems and service complaints
- Installation workflow and technician assignment
- GPS/map or address grouping for field collectors
- Customer churn, revenue, and collection trend analytics
- Multi-branch or multi-ISP tenancy if the product may serve multiple businesses
- Bengali numeral/English numeral toggle for printed receipts
- PWA support for field staff and limited offline data capture (carefully sync payments to avoid duplicates)

## 10. Implementation Phases

### Phase 0 — Requirements & business rules
Confirm:
- One ISP or multiple ISP organizations?
- WiFi ID format and whether auto-generated IDs are allowed
- Monthly billing policy, billing start, due day, prorating, grace period, late fees
- Payment allocation order and partial payment policy
- Which roles can edit/reverse payments or suspend customers
- Whether collectors are limited by area
- Receipt format and Bangla/English needs

**Deliverable:** agreed rules and sample bill/receipt.

### Phase 1 — Project foundation
- Create Next.js TypeScript app and Tailwind setup
- Add component library, Zod, React Hook Form, Mongoose
- Configure MongoDB, environment variables, and deployment preview
- Build shared layout, navigation, error handling, and logging
- Add authentication and permission middleware/helpers
- Seed Super Admin, roles, packages, and areas

**Deliverable:** secure app shell and login.

### Phase 2 — Customer management
- Create customer and edit forms
- WiFi ID uniqueness and assignment flow
- Customer table, search, pagination, and filters
- Customer details page and archive workflow
- Call and WhatsApp buttons with phone normalization
- Audit log for customer changes

**Deliverable:** staff can manage customers and contact them.

### Phase 3 — Billing engine
- Define bill schema and billing rules
- Build bill preview and monthly bill generation
- Prevent duplicate bills
- Bill list, customer bill history, due date/status handling
- Server-side calculations and reconciliation

**Deliverable:** reliable monthly bills and due balances.

### Phase 4 — Payment & receipts
- Record full/partial payment
- Payment allocation to bills
- Receipt number generation and printable receipt
- Payment history, reversal workflow, audit trail
- Collector daily closing

**Deliverable:** accurate collection and customer ledger.

### Phase 5 — Due management & reports
- Due/overdue list and aging buckets
- Follow-up status and next-contact date
- Dashboard cards and charts
- Reports listed in Section 4G
- CSV export with permission checks

**Deliverable:** manager and collectors can follow up and monitor results.

### Phase 6 — User/role administration & hardening
- Role/permission management UI
- Staff assignment by area
- Test permission boundaries
- Rate limiting, session hardening, backup and restore procedure
- Performance checks and audit review

**Deliverable:** safe multi-user release.

### Phase 7 — Enhancements
- CSV import
- Bangla UI/receipt
- Reminder scheduling
- Customer portal
- Payment gateway, SMS, WhatsApp Business, or router integration as separate scoped projects

## 11. Testing Checklist

- Customer creation rejects duplicate WiFi ID
- Phone normalization handles common Bangladeshi formats
- User without permission cannot access protected server action/API
- Collector cannot view out-of-area customers if area restriction is enabled
- Bill generation does not duplicate bills on retry
- Bill totals and due dates follow agreed policy
- Full and partial payments allocate correctly
- Reversed payment restores balances and remains auditable
- Receipt numbers remain unique under concurrent collection
- Reports reconcile to bill/payment ledger
- Export cannot bypass permissions or filters
- WhatsApp opens the correct normalized number and encoded message
- `tel:` works on supported mobile devices; desktop limitation is explained
- Responsive UI works on common phone widths
- Backup can be restored in a test environment

## 12. MVP Acceptance Criteria

The first production-ready version is complete when:
1. Admin can create/edit/archive customers and assign unique WiFi IDs.
2. Staff can search and filter customers by ID, name, phone, area, and status.
3. Customer list provides call, WhatsApp, and record-payment actions.
4. Monthly bills can be generated without duplicates.
5. Full and partial payments produce accurate balances and receipts.
6. Due and collection reports are filterable and exportable.
7. Roles and permissions are enforced on the server.
8. Important changes and financial actions are auditable.
9. The app is responsive, backed up, and deployed securely.

## 13. Recommended MVP Scope

For the fastest reliable launch, build in this order:

**Customers + WiFi ID → Roles & permissions → Monthly bills → Payments & receipts → Due list → Reports → Call/WhatsApp contact logs → CSV import and reminders.**

Do not start with automated WhatsApp sending, router control, or payment gateway integration. Those require provider/infrastructure setup and add complexity. First make the customer, bill, and payment ledger accurate and auditable.
