# 01 — Product specification

The name is **Gaffyard**, from "gaffer" (the head of a film set's lighting department) and "yard" (where equipment lives). It is always written as one word.

## 1. What it is

A multi-tenant platform for cinema, film and AV equipment rental houses. Each rental house (a tenant) gets four connected applications under its own brand:

1. **Storefront** — public catalog and booking.
2. **Customer portal** — where productions manage quotes, orders, documents and payments.
3. **Ops console** — where rental desk and warehouse staff quote, prep, check out, check in and repair.
4. **Back office** — where owners and finance run pricing, billing, staff, analytics and branding.

A fifth application, the **platform console** for the platform operator (tenants, plans, billing), comes with the server phase.

## 2. Why this can stand next to existing tools

Research into Rentman, Current RMS, Booqable, Flex, HireHop and EZRentOut, and into the published terms of real rental houses, points to four gaps (sources in doc 07):

| Gap in existing tools | Gaffyard's answer |
|---|---|
| Insurance certificate handling is manual; houses phone insurers and track expiry by hand | A certificate workflow: upload, required-fields checklist (loss payee, additional insured, limits vs order replacement value, dates cover the rental), expiry alerts, and order blocking until verified or a damage waiver is applied |
| The client's own prep visit is not modelled | Prep-bay booking and a shared prep checklist between house staff and the client's camera assistant |
| Loss and damage claims live in email and spreadsheets | An incident console: photos with pinned notes, repair or replacement costing, customer notification, link to deposit and invoice |
| Customer portal and payments are missing or bolted on; reviewers complain of page-hopping and steep learning curves | One integrated portal, and staff screens built on one consistent design system with a command palette and linkable filtered views |

## 3. Users and roles

Roles are named sets of permissions that each tenant can edit (doc 03 section 7). Defaults:

### Rental house staff

| Role | Main jobs |
|---|---|
| Owner / admin | Configuration, pricing, staff, branding, all reports |
| Rental agent | Customers, quotes, orders, availability conflicts, sub-rentals, messages |
| Warehouse technician | Pick lists, prep, scanning out and in, transfers |
| Service technician | Inspections, quarantine, repairs, test records |
| Finance | Invoices, payments, deposits, credit notes, tax, credit terms |

### Customer organisation

| Role | Main jobs |
|---|---|
| Account owner (producer) | Approves quotes, pays, manages the team |
| Production manager / coordinator | Builds requests, manages orders, documents, logistics |
| Crew (director of photography, camera assistant, gaffer) | Builds and shares gear lists, attends prep; cannot commit money |
| Accounts payable | Invoices and payments only |

## 4. Scope by application

### 4.1 Storefront

- Home and campaign pages; categories, brands and curated collections.
- Catalog search with filters; model detail with specs, included and optional accessories, compatible items, and live availability for the chosen dates and location.
- Kits and packages with their contents.
- Model comparison.
- Gear list (the cart): rental period, pickup location or delivery, quantity, price preview with the tenant's rate rules.
- Booking flow: period → fulfilment → insurance (upload certificate or take the damage waiver) → review → deposit.
- Custom quote request for large jobs.
- Gear advisor: a chat that turns a shoot description and budget into a suggested list, citing catalog items.
- Help centre and rental policies.
- Sign-in, sign-up, invitation acceptance, password reset.

### 4.2 Customer portal

- Home: upcoming pickups, returns due, quotes awaiting a decision, expiring documents, balance.
- Productions (projects) grouping quotes and orders.
- Quotes: view, compare revisions, accept with e-signature, decline with a reason.
- Orders: status timeline, items, logistics, prep-bay booking, extension and early-return requests, incident history.
- Invoices and payments; deposits and their release.
- Documents: insurance certificates, tax exemption, identification status, signed contracts.
- Saved gear lists, shareable with the team.
- Messages with the rental desk, per order.
- Team and roles; notification preferences; account settings.

### 4.3 Ops console

- **Today:** pickups, returns, late items, shortages, documents awaiting verification, prep bays in use.
- **Quotes and orders:** builder with line groups, live conflict detection, alternatives, sub-rental cover, discounts, revisions; pipeline board; filtered tables with saved views.
- **Fulfilment:** pick lists grouped by category or case; prep with scan-to-allocate and per-item checks; desk check-out (identity check, signature, condition photos); check-in with scan, condition, missing-item handling and automatic incident creation.
- **Availability planner:** timeline by model and by asset with bookings, buffers, repairs and shortages.
- **Inventory:** models, serialized assets, bulk stock, kits, accessories rules, locations, transfers, stock takes.
- **Maintenance:** inspection and test schedules, quarantine, repair tickets and costs.
- **Incidents:** damage and loss cases from report to resolution.
- **Customers:** organisations, contacts, credit terms, document verification queue, history.
- **Sub-rentals:** suppliers, sub-rental orders, cost tracking.
- **Messages and notifications.**
- **Command palette** to jump to any order, asset or customer and run common actions.

### 4.4 Back office

- Dashboards: overview, quote conversion funnel, period comparison, revenue mix, asset utilisation and return on investment, targets.
- Billing: invoices, credit notes, payments, deposits, refunds, taxes and exemptions.
- Pricing: rate cards, duration factor tables, weekend and weekly rules, discounts, damage waiver, late fees, cancellation policy.
- Catalog management: categories, models, descriptions, media.
- Staff, roles and the permission matrix.
- Locations, business hours, buffer defaults, overbooking policy.
- Document and email templates.
- Brand and theme studio.
- Audit log.
- Tenant onboarding wizard.

## 5. Explicitly out of scope for the client-first phase

Real payments, real file storage, real identity verification, email and SMS delivery, a real language model for the advisor, accounting-system sync, and crew or vehicle scheduling. Each has a named port (doc 03 section 9). A port's interface and mock adapter are written when the first screen needs them (DEC-32), so the screens are complete and the integration is a later, isolated change.

## 6. Product-wide requirements

| Area | Requirement |
|---|---|
| Accessibility | WCAG 2.2 AA |
| Languages | English and Arabic at launch, full right-to-left support; more locales by adding catalogs only |
| Devices | Storefront and portal: phone-first. Ops console: desktop for the desk, tablet and phone for the warehouse floor. Back office: desktop-first, usable on tablet |
| Branding | Per-tenant theme preset, accent colour, logo, light and dark |
| Regional | Per-tenant currency, time zone, tax rules, date and number formats |
| Performance | Budgets in doc 05 section 7 |
| Trust | Every state change is attributed and recorded in the audit log; issued invoices are immutable |
| Demo | Seeded demo tenants with realistic data and a reset action |
