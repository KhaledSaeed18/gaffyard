# 02 — Domain model

The vocabulary, records, lifecycles and rules of a rental house, as this product models them. It is grounded in how Rentman, Current RMS, Booqable, Flex and HireHop work and in the published terms of real rental houses (sources in doc 07). Everything in sections 4–6 is implemented once, as pure functions in `packages/domain`.

## 1. Ubiquitous language

One word per concept, used in code, API and UI copy.

| Term | Meaning | Industry synonyms not used here |
|---|---|---|
| Model | A kind of equipment in the catalog (a specific camera body) | product |
| Asset | One physical, serialized unit of a model | stock item, serial |
| Bulk stock | A model tracked by quantity per location, without serials | quantity item |
| Kit | Models rented together. *Virtual* kit: contents can be swapped, availability is limited by the scarcest component. *Fixed* kit: a physical case with set contents that moves as one | package, combination, container |
| Accessory rule | How an accessory attaches to a model: *mandatory*, *default* (pre-filled, removable) or *optional* | |
| Production | A customer's project that groups quotes and orders | project, job |
| Quote | A priced offer; does not hold stock unless a hold is placed | estimate, quotation |
| Order | A confirmed booking that reserves stock | job, opportunity |
| Line | One row of an order: rental, sale, service or sub-rental | |
| Allocation | The link between a rental line and the specific asset fulfilling it | |
| Pick list | The warehouse document for one pickup of an order | pull sheet, packing list |
| Manifest | The record of what actually left and what is due back | |
| Prep | Picking, testing and staging before check-out; the client's camera assistant may attend in a prep bay | |
| Check-out / check-in | Gear leaving to, and returning from, the customer | book out, scan out, return scan |
| Buffer | Time blocked before or after a rental for cleaning, charging and inspection | turnaround |
| Shortage | Demand above available stock for a period | |
| Sub-rental | Renting from another house to cover a shortage | cross-hire, sub-hire |
| Quarantine | Stock removed from availability pending inspection or repair | |
| Incident | A damage, loss or theft case | L&D |
| COI | Certificate of insurance naming the house as loss payee and additional insured | |
| Damage waiver | A fee that limits the customer's liability when no COI is provided | |
| Deposit hold | A card pre-authorisation held against loss or damage | |

## 2. Records

Every record has `id`, `tenantId`, `version`, `createdAt`, `updatedAt`, and is written to the audit log on change.

### Catalog and stock

| Record | Key fields | Relations |
|---|---|---|
| Category | name, slug, parent | tree of categories |
| Model | name, brand, category, specs, media, tracking mode (serialized or bulk), replacement value, rate card, buffer before and after, shortage limit, inspection requirements | has assets or bulk stock; accessory rules to other models |
| Asset | serial number, barcode, location, condition status, purchase date and cost, notes | belongs to a model; has inspections, repairs, allocations |
| Bulk stock level | model, location, quantity owned, quantity quarantined | |
| Kit | name, kind (virtual or fixed), components with quantities, kit price rule | components are models; a fixed kit also has its own asset record |
| Location | name, address, hours, prep bays | referenced by assets, bulk stock, transfers, pick lists and staff |
| Transfer | from, to, lines, dispatched and received times | moves assets or bulk quantity |

Rules of a location, approved by the owner on 2026-12-26:

- **Its name is unique for the tenant,** whatever its case, its spaces and the encoding of its letters, because staff pick a location by its name. `nameKey` in `packages/domain` gives the text to compare; a database needs it for its unique index.
- **The last location cannot be deleted,** because every order is picked up from one and returned to one.
- **Opening hours are one span for each day,** or the day is closed. The span ends before midnight, and there are no breaks in it. A current limit, confirmed by the owner on 2026-12-26 as not needed now. To be looked at again when a tenant needs more: it would change the shape of the data in the contract.
- **For M1:** a location that an asset, bulk stock, a pick list or a member of staff refers to must not be deleted for good. Either the API refuses (`location_in_use`), or the location is archived. To be decided with the first record that refers to one.

### Customers

| Record | Key fields | Relations |
|---|---|---|
| Customer organisation | name, billing details, tax exemption, credit terms (prepay by default), risk flags | has contacts, productions, documents |
| Contact | name, email, phone, portal role | may be a portal user |
| Production | name, dates, type | groups quotes and orders |
| Document | type (COI, tax certificate, ID check result, signed contract), file, validity period, verification status, reviewer | belongs to an organisation, optionally to an order |
| COI detail | insurer, policy number, limits, loss payee named, additional insured named, valid from and to | extends a document |

### Commercial

| Record | Key fields | Relations |
|---|---|---|
| Quote | number, revision, rental period, fulfilment method, line groups, totals, expiry, optional stock hold with its own expiry | belongs to a production; revisions supersede each other |
| Order | number, rental period, fulfilment, lines, totals, insurance decision (COI or waiver), signed contract | created from an accepted quote or directly |
| Line | type, model or kit, quantity, unit rate, billing factor, discount, tax, source (own stock or sub-rental) | has allocations |
| Allocation | asset (or bulk quantity), fulfilment status | belongs to a line and a pick list |
| Pick list | location, scheduled time, status | one per pickup |
| Sub-rental order | supplier, lines, period, cost | covers named lines |
| Invoice | number (assigned on issue), lines, tax, totals, due date | belongs to an order; corrected only by credit note |
| Credit note | invoice, lines, reason | |
| Payment | method, amount, status, provider reference | applies to invoices |
| Deposit hold | amount, authorised at, expires at, captured or released | belongs to an order |

### Service

| Record | Key fields | Relations |
|---|---|---|
| Inspection type | name, interval, mandatory or advisory | set per model |
| Inspection result | asset, type, result, date, next due | |
| Repair ticket | asset, fault, reporter, technician, parts and labour cost, outcome | may come from an incident |
| Incident | type (damage, loss, theft), order, assets, photos with pinned notes, assessed cost, customer liability, resolution | may create repair tickets and invoice lines |

### People and system

| Record | Key fields |
|---|---|
| Staff user | name, email, roles, locations |
| Role | name, permission keys |
| Conversation and message | participants, order link, body, attachments, read state |
| Notification | recipient, type, subject link, read state |
| Audit entry | actor, action, subject, before and after, time, correlation id |
| Tenant settings | branding, currency, time zone, locales, tax rules, pricing defaults, policies |

## 3. Lifecycles

Commercial status and warehouse status are separate, as in Rentman: an order can be confirmed while part of it is out and part is already back. Order fulfilment state is always derived from its allocations, never stored by hand.

### Quote

`draft → sent → accepted | declined | expired`; a new revision marks the previous one `superseded`. Accepting requires the e-signature of a contact allowed to commit money and creates the order.

### Order (commercial)

`confirmed → active → closed`, or `cancelled`.

- `confirmed`: stock is reserved at model level.
- `active`: from the first check-out until everything is back and inspected.
- `closed`: all allocations resolved, invoices issued, deposits settled.
- `cancelled`: only before the first check-out; the cancellation policy decides the fee.

### Allocation (warehouse)

`reserved → allocated → prepped → out → returned → cleared`, with side exits:

- `reserved`: a model-level claim; no asset chosen yet. Assets are assigned as late as possible to keep flexibility.
- `allocated`: a specific asset is assigned (by scan).
- `prepped`: tested and staged.
- `out`: with the customer.
- `returned`: scanned back in; awaiting inspection.
- `cleared`: inspected and back in stock.
- `quarantined`: returned with a fault; opens an incident.
- `missing`: not scanned back when the return is finalised; opens an incident.

A status can step back one stage with permission (for example un-prep), never from `cleared`.

Derived order fulfilment labels shown to users: *awaiting prep, prepping, ready, partly out, out, partly returned, returned, overdue*.

### Asset condition

`in service ↔ quarantined → in repair → in service`, or `→ written off`; also `lost` and `sold`. Only `in service` assets count as stock.

### Repair ticket

`open → in progress → completed | unrepairable`.

### Incident

`reported → assessing → awaiting customer → resolved`, with resolution one of: no charge, repair charged, replacement charged, insurance claim.

### Invoice

`draft → issued → partly paid → paid`, or `void`. A draft has no number and can be deleted. An issued invoice is immutable; corrections are credit notes.

### Deposit hold

`authorised → released | captured (partly or fully) | expired`. Card holds expire (about seven days by default at Stripe, longer only where the card network allows), so a rental longer than the hold window needs scheduled re-authorisation or a charged deposit. The model carries `expiresAt` and the ops console warns before it lapses.

### Document

`uploaded → in review → verified | rejected`, then `expired` when its validity ends.

## 4. Availability

For a model, location and period, availability is computed, never stored:

```
free(moment)      = units that belong to the location (not lost, sold or written off)
                  + units of transfers that have arrived, and of sub-rentals that are there
                  − reservations whose blocked window contains the moment
                  − units of transfers that have left
                  − units that are not for rent at that moment: in quarantine or repair,
                    with a mandatory inspection that is overdue †, or inside a fixed kit
available(period) = the lowest free(moment) at any moment of the period
```

The period is the blocked window of the new rental, so with its own buffers †. **†** marks what is open until the owner confirms it; the list is below the examples.

The last line, `available(period) = …`, was decided by the owner on 2026-12-27. Before, every reservation that overlaps the period was subtracted, which reported shortages that do not exist: of two units, one booked on Monday and one on Friday, none seemed to be free from Monday to Friday, although one is free all week.

Rules:

1. **Blocked window.** A reservation blocks `[start − buffer before, end + buffer after)`. Buffers are set per model with a tenant default.
2. **Quotes do not reserve.** A quote can carry an explicit hold with an expiry; held quantity counts as reserved until then. Demand from quotes without a hold is shown separately as "quoted". A confirmed order that staff change is accepted again by the customer only when its total rises (decided by the owner on 2026-12-27). Until then the added lines hold stock like a quote with a hold, for a length that is open †.
3. **Model first, asset late.** Orders reserve quantity of a model. A specific asset is tied only at allocation.
4. **Reality overrides plan.** An early return frees stock when it is cleared. A late return extends the blocked window to "now plus buffer" and may then collide with other reservations. That is a shortage only when the number of free units falls below zero.
5. **Unavailable stock.** Quarantined, in-repair, lost and written-off assets are excluded. An asset with an overdue *mandatory* inspection cannot be allocated, prepped or checked out; an overdue *advisory* inspection only warns.
6. **Kits.** A virtual kit's availability is the minimum over its components of `available ÷ quantity per kit`. A fixed kit is an asset in its own right, and its contents are not separately rentable while it is intact.
7. **Accessories.** Mandatory accessories are reserved with their parent and cannot be reduced below the rule's quantity.
8. **Overbooking policy.** Per tenant: *prevent* (the default) or *allow with warning*. A model may set a shortage limit, the quantity by which it may be overbooked, for items the house can always source.
9. **Shortage resolution**, offered in cost order: an alternative model, a transfer from another location, a sub-rental.
10. **Locations.** Availability is shown per location and in total (how the total is counted is open †); an order draws from its pickup location unless a transfer is planned.
11. **Granularity.** Periods are date-times in the tenant's time zone; pickup and return times follow location hours.

### Availability: worked examples

As `availability.ts` in `packages/domain` calculates it. Each row is a test. The days are those of the week of Monday, 2 March 2026. *All week* is from Mon 09:00 to Fri 17:00. Where a row names no buffer there is none. Rows with † rest on an open point, listed below.

| Stock and what happens to it | Asked for | Available | When it is that low, and why |
|---|---|---|---|
| 2 units; A is booked Mon 09:00 to 17:00, B Fri 09:00 to 17:00 | All week | 1 | Mon because of A, Fri because of B |
| 1 unit, booked until Wed 10:00 | From Wed 10:00 | 1 | A booking that ends and one that starts at the same instant do not meet. From Wed 09:59 it is 0 |
| The same with a buffer of 4 hours after a rental | From Wed 10:00 | 0 | Until Wed 14:00. From then on it is 1 |
| 1 unit, booked from Wed 12:00, with the same buffer | Mon 09:00 to Wed 10:00 | 0 † | Wed 12:00 to 14:00: the new rental needs its own buffer until 14:00 |
| 2 units; one booking until Wed 10:00, the next from Wed 10:00 | All week | 1 | The whole time, first because of one and then of the other |
| No unit; a transfer brings 2 on Wed 12:00 | All week | 0 | Until Wed 12:00, and no booking is the reason. From then on it is 2 |
| 2 units; one leaves with a transfer, or goes into quarantine or repair, on Wed 12:00 | All week | 1 | From Wed 12:00, because of that |
| 5 units; the mandatory inspection of one is due on 31 March, and today is 1 March | 10 to 12 April | 5 † | A day in the future takes nothing away. Staff get a warning about that unit |
| The same, and it is 31 March, 23:59 in the tenant's zone | 10 to 12 April | 5 † | On the day itself the unit is still good |
| The same, and it is 1 April, 00:00 | 10 to 12 April | 4 † | The whole time, until the unit has passed |
| 1 unit, booked until Tue 17:00; a sub-rental covers this booking | All week | 1 | The whole time |
| 2 units, one of them in quarantine | All week | 1 | The whole time, because of the quarantine |
| 1 unit, booked all week; a sub-rental covers a second booking on Tue and Wed, whose buffers are 1 hour before and 4 after | All week | −1 † | In those buffers, if the sub-rental lasts only as long as the rental. It is 0 if it lasts as long as the rental with its buffers |
| No unit; a sub-rental until Tue 17:00 | All week | 0 | From Tue 17:00 |
| No unit | All week | 0 | The whole time, for no other reason |
| 1 unit, booked Mon 13:00 to 17:00 | Mon 09:00 to 12:00 | 1 | Until 14:00 it is 0, from 13:00 on |
| Los Angeles: 1 unit, back on Sat 7 Mar 18:00, buffer of 24 hours | From Sun 8 Mar 19:00 | 1 | From 18:59 it is 0: that night has an hour less |
| 1 unit, promised 3 times | All week | −2 | Below zero is the size of the shortage |
| 1 unit, a hold on it for Thu and Fri that expires on Wed 12:00 | Thu and Fri | Asked before Wed 12:00: 0. Asked from then on: 1 | Until it expires, a hold counts for its whole rental |

The number counts units and not certain ones. How many units one rental can keep all the time is a second answer: the units that are here and for rent for the whole blocked window, with a name or without, less the most that is claimed at one moment of it. Which assets nobody has a claim on is the third.

| Units | Asked for | Available | Units for all the time | Assets that nobody claims |
|---|---|---|---|---|
| A and B; A is allocated to a booking on Mon, B to one on Fri | All week | 1 | 1 | None, until staff give both bookings the same asset |
| A comes with a transfer on Wed 09:00, B leaves with one on Thu 09:00 | All week | 1 | 0 † | None, and staff cannot change that |
| 1 unit of bulk stock; another comes on Wed 09:00, and one leaves on Thu 09:00 | All week | 1 | 0 † | Bulk stock has no assets. Nobody can tell which unit leaves, so it may be the one that would have stayed |
| 2 units of a supplier without a name, all week | All week | 2 | 2 | None that has a name |
| A and B; A is in quarantine and in repair, both until further notice | All week | 1 | 1 | B. Two reasons, and still one unit less |
| A and B; A is in repair and allocated to a booking for all week | All week | 0 | 0 | B, and the booking needs it in the place of A † |
| A and B; a customer has A from 00:00 to 10:00, and at 05:00 its mandatory inspection becomes overdue | 06:00 to 09:00 | 1 | 1 | B. The customer has A already, so the booking needs no other |
| A and B; a customer has A from 00:00 to 10:00, brings it back broken at 03:00 and needs another | 04:00 to 09:00 | 0 | 0 | B, and the customer needs it. The order no longer names A as handed over |
| A and B; a customer brought A back damaged at the end of the rental, on Wed 10:00, and it is in quarantine. The buffer of the booking runs until 14:00 | From Wed 10:00 | 1 | 1 | B. The order still names A as handed over, so its buffer does not take B † |

The transfers of an asset say where it is, whatever the stock of the location lists. The last one before a moment brought it or took it away. Before the first one, an asset that arrives was not here, and one that leaves was. There is one exception, for an asset with a sub-rental that has ended after its last transfer, or without one: here the stock counts. If the stock lists the asset, the house has bought it, and it stays. But if the next transfer brings it, it is somewhere else until then.

| One asset | Asked for | Available | Why |
|---|---|---|---|
| It came with a transfer on Mon 09:00, and leaves with another on Wed 09:00 | From Wed 09:00 | 0 | The transfer that takes it away |
| It belongs to a supplier and is here from Tue 09:00 to Thu 09:00. On Wed 09:00 a transfer takes it to another location | Wed 09:00 to Thu 09:00 | 0 | The transfer. From Thu 09:00 on it is 0 because the sub-rental is over |
| The house has bought it from the supplier, whose sub-rental ended on Wed 09:00 | From Wed 09:00 | 1 | What belongs to the location stays |
| It left with a transfer on Mon 09:00, and was here again as a sub-rental from Tue 09:00 to Wed 09:00. The stock lists it | From Wed 09:00 | 1 | The house has bought it during the second sub-rental. If the stock does not list it, it is 0 |
| A sub-rental of it ended on Tue 09:00, and a transfer brings it at that instant or later | From Thu 09:00 | 1 † | A unit that arrives when its sub-rental ends, or after it, is one that the house has bought |
| A sub-rental of it ended on Tue 09:00, and a transfer brings it on Wed 09:00 | Tue 09:00 to Wed 09:00 | 0 | It has not arrived yet, whether the stock lists it already or not |
| A sub-rental of it ended on Tue 09:00, and a transfer out of here follows on Wed 09:00 | From Thu 09:00 | 0 | The sub-rental is over. The transfer took nothing away |

A unit of a supplier that moves to a second location is a sub-rental there too. It is sub-rented from Tue 09:00 to Thu 09:00 and arrives on Wed 09:00:

| What is passed for the second location | From Tue 09:00 | From Wed 09:00 | From Thu 09:00 |
|---|---|---|---|
| Only the transfer: wrong, it never goes back | 0 | 1 | 1 |
| The transfer, and the sub-rental as recorded: wrong, it is there too early | 1 | 1 | 0 |
| A sub-rental from its arrival to its end, and no transfer | 0 | 1 | 0 |

**What the caller must ensure.** The functions see only the units and windows that they are given:

- All of them are of one model at one location.
- An order that is being changed is asked about without its own windows, and a quote that becomes an order without its hold.
- A line of which some units are back is split.
- A quarantine and a repair are passed without an end. A unit that is cleared is left out.
- Assets that a customer has got are named as handed over, also when they are back at the end of the rental. The order needs no other in their place, so one that is not for rent any more is missing once. If an asset is not named, the code takes two units away: too few are offered, never too many.
- An asset that came back and has to be replaced is no longer named as handed over. Neither is one that has gone out again with another order: two orders that have the same asset at once are refused, where both touch the period asked about.
- A transfer has no end either. The way back is another transfer. Two transfers of one asset at the same instant are refused.
- A return that is late has the end that is expected now.
- Units without a name are passed for one reason at a time. One that a customer has, or that came back damaged, is not passed as overdue or in quarantine while its order still counts it. Units that a transfer has brought or taken are either in the stock or in the window of the transfer, and the sub-rental of one that leaves early ends then. For assets with a name, the code sees to both.
- A unit of a supplier that moves to another location is passed there as a sub-rental from its arrival to its end, and not as a transfer. One that would arrive at the end or later is not passed.
- The stock lists a unit of a supplier only when the house owns it. One whose first hire is still to come is not listed. If it is listed, and a transfer takes it away during that hire, it counts as here before the hire too, and is offered although it has never been here.
- The sub-rental for a booking lasts as long as the booking with its buffers.

**† Open until the owner confirms.** The rules above do not settle these. The code does what is written here, provisionally:

- A new booking needs units for its own buffers too, and not only for the rental.
- "Available" is the count of units, whichever they are. Staff can get a warning when one rental cannot keep as many units all the time as were asked for. The warning can come although staff could avoid the change, when another booking could use a unit that is here for a part of the time.
- An order whose asset is not for rent any more needs another unit in its place, unless the customer already has the asset.
- When a unit goes into quarantine as it comes back, the buffer of its order lapses: the order takes no other unit for it.
- A unit that arrives with a transfer when its sub-rental ends, or after it, has been bought by the house.
- A transfer counts from its planned dispatch and its planned arrival, which the real times replace. On the way the units count nowhere. The record of a transfer needs these two fields.
- A quarantine and a repair last until the asset is cleared. An expected date may be shown and does not count. The end of a sub-rental does count: its units are gone from that moment on.
- An inspection that is due on a day is good until that day ends in the tenant's time zone, and overdue from the start of the next.
- Only a mandatory inspection that is overdue now takes a unit away, from now until it has passed. A day in the future takes nothing, or else nobody could book a unit beyond its next inspection: a month ahead at most, with monthly ones. So a booking can be confirmed for a unit that becomes overdue before the pickup or during the rental. Staff get the day as a warning, and rule 5 stops the checkout if the inspection was not done. The alternative is to take the unit away from the due day on.
- A sub-rental has to cover the buffers of its booking too. The alternative is that the units of a supplier need no buffer.
- There is no total over all locations yet. It can be the sum of the results of the locations, or a number labelled "with a transfer", which counts all units as if they were in one place.
- Lines that staff added to a confirmed order hold stock for the tenant's default length of a hold.

### Rental periods: worked examples

What the rules above mean for days and times, as `rental-period.ts` and `zoned-time.ts` in `packages/domain` calculate it. Each row is a test. All times are those of the tenant's time zone (rule 11), whoever looks at them. The clocks in Los Angeles go forward on 8 March 2026 and back on 1 November 2026; in Dubai they never change.

**†** marks a reading that no rule here settles. The code follows the table until the owner has decided. What happens to a time that a change of the clock skips or repeats, and that a buffer is time that passes, are decisions of DEC-58.

| Where | Pickup | Return | Passes | Calendar days it touches | Periods of 24 hours begun |
|---|---|---|---|---|---|
| Los Angeles, clocks go forward | Sat 7 Mar 10:00 | Mon 9 Mar 10:00 | 47 h | 3: 7, 8, 9 Mar | 2 |
| Los Angeles, a day of 23 hours in it | Sat 7 Mar 23:30 | Mon 9 Mar 00:15 | 23 h 45 min | 3: 7, 8, 9 Mar | 1 |
| Los Angeles, clocks go back | Sat 31 Oct 10:00 | Mon 2 Nov 10:00 | 49 h | 3: 31 Oct, 1, 2 Nov | 3 † |
| Dubai, the same days | Sat 31 Oct 10:00 | Mon 2 Nov 10:00 | 48 h | 3: 31 Oct, 1, 2 Nov | 2 |
| Los Angeles, over midnight | Fri 6 Mar 17:00 | Sat 7 Mar 09:00 | 16 h | 2: 6, 7 Mar | 1 |
| Los Angeles, back at midnight | Fri 6 Mar 09:00 | Sat 7 Mar 00:00 | 15 h | 1: 6 Mar, because the end is not part of the period | 1 |
| Dubai, a minute more than a day | Mon 2 Mar 09:00 | Tue 3 Mar 09:01 | 24 h 1 min | 2: 2, 3 Mar | 2 |
| Dubai, over the end of the year | Thu 31 Dec 2026 12:00 | Sat 2 Jan 2027 12:00 | 48 h | 3: 31 Dec, 1, 2 Jan | 2 |
| Dubai, no length | Mon 2 Mar 09:00 | Mon 2 Mar 09:00 | 0 h | none; not a valid period | 0 |

| Moment | Result |
|---|---|
| Pickup at 08:00, open from 08:00 to 18:00 | Inside the opening hours. A millisecond earlier is outside |
| Return at 18:00, open from 08:00 to 18:00 | Inside †. A millisecond later is outside |
| Pickup on a Sunday on which the location is closed | "Closed that day", which is another reason than "outside opening hours" |
| Fri 6 Mar 12:00 in Los Angeles, seen from Dubai, where it is Sat 7 Mar 00:00 | A Friday, with the opening hours of a Friday |
| Los Angeles, 8 Mar 02:30, which no clock shows | 03:30: the time moves forward by the hour that is missing |
| Los Angeles, 1 Nov 01:30, which the clock shows twice | The first of the two |
| Return at 10:00, cut-off time 10:00 | Not after the cut-off time. A millisecond later is after it |
| Pickup Sat 7 Mar 10:00, return 18:00 in Los Angeles, buffers of 90 minutes before and 24 hours after | Blocked from 08:30 to Sun 8 Mar 19:00: a buffer is time that passes, and that night has an hour less |

## 5. Pricing

A price is computed from the rental period and the tenant's rules; inputs and outputs are stored on the line so a quote never changes silently.

```
line total = unit day rate × quantity × billing factor(period) − discounts
order total = Σ lines + damage waiver + fees + tax
```

| Rule | Model | Typical values seen in the market |
|---|---|---|
| Billing factor | A factor table mapping chargeable days to a multiplier; several tables per tenant, assignable per category or model | A week billed as 3 day-rates at some houses ("3-day week"), 4 at others |
| Chargeable days | Counted by the tenant's day rule: calendar days, or 24-hour periods, with a return cut-off time | Return after 10:00 adds a day |
| Weekend rule | Optional: Friday-afternoon pickup to Monday-morning return bills a set number of days | 1 day, or 1.5 |
| Discounts | Per line and per order, percentage or amount, with a permission-gated ceiling and a reason | no reliable market figure found |
| Customer terms | Rate-card and discount overrides per customer | |
| Kit price | Sum of components, or a set kit rate | |
| Damage waiver | Percentage of rental charges with a deductible, applied when no verified COI covers the order; never covers theft or loss unless the tenant says so | One house charges 15 % of rental with a $2,500 deductible; others cap liability at 10 % of replacement cost |
| Deposit | Fixed amount, percentage of replacement value, or the COI deductible | from a small minimum up to full replacement value |
| Late fee | Additional chargeable days, optionally capped; replacement value after a set number of days unreturned | |
| Cancellation | Tiers by notice period | free until 24 hours before, then one day's rate or more |
| Tax | Tenant tax rules by line type, with customer exemption on a verified certificate | |
| Rounding | Banker's rounding at line level in minor units; totals are sums of rounded lines | |

## 6. Insurance and release rules

An order can be checked out only when all release conditions hold. The ops console shows them as a checklist and the API enforces them:

1. A verified COI whose dates cover the rental period, whose limit covers the order's total replacement value, and which names the house as loss payee and additional insured — **or** the damage waiver is applied and allowed for this order's value.
2. Required deposit hold authorised and not expiring before the return date, or deposit charged.
3. Payment terms met (prepay customers have paid).
4. Identity check passed for a first-time customer, and the person collecting matches the authorised contact.
5. Contract signed.
6. No allocated asset has an overdue mandatory inspection.

An admin can override a condition with a recorded reason; the override is written to the audit log.

## 7. Permissions

Permission keys follow `resource.action`. The full list lives in `packages/contracts`; the default role matrix:

| Capability | Owner | Rental agent | Warehouse | Service | Finance |
|---|---|---|---|---|---|
| Quotes and orders: create, edit | ✓ | ✓ | view | view | view |
| Discount above ceiling, release override | ✓ | — | — | — | — |
| Prep, check-out, check-in | ✓ | ✓ | ✓ | — | — |
| Inventory: edit models and assets | ✓ | view | ✓ | ✓ | view |
| Quarantine, repairs, inspections | ✓ | view | report | ✓ | view |
| Incidents: assess and charge | ✓ | ✓ | report | assess | charge |
| Invoices, payments, refunds | ✓ | view | — | — | ✓ |
| Customer documents: verify | ✓ | ✓ | — | — | ✓ |
| Pricing, tax, policies | ✓ | view | — | — | view |
| Staff, roles, branding, settings | ✓ | — | — | — | — |
| Financial figures visible | ✓ | ✓ | — | — | ✓ |

Customer-side roles: account owner (everything for the organisation), manager (requests, orders, documents; accepts quotes if granted), crew (gear lists, prep, view orders; no prices if the organisation hides them), accounts payable (invoices and payments only).

## 8. Key measures

| Measure | Definition |
|---|---|
| Time utilisation | Days out ÷ days in service, per asset, model, category |
| Financial utilisation | Annualised rental revenue ÷ acquisition cost |
| Quote conversion | Accepted quotes ÷ sent quotes, with decline reasons |
| On-time return rate | Returns on or before due ÷ all returns |
| Shortage rate and sub-rental spend | Orders needing cover; sub-rental cost as a share of revenue |
| Repair cost per asset | Parts and labour over the asset's life, against its revenue |
| Days sales outstanding | Average days from invoice issue to payment |

## 9. Points still to validate with a real rental house

The research could not confirm these from primary sources; they are modelled as configurable and should be checked with a practitioner before the server phase:

- How houses name "in inspection" and "retired" in day-to-day use.
- Typical discount levels off the book rate.
- Whether accounts payable is commonly a separate portal user.
- Data-retention rules for identity documents in the launch market.
