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
| Line | One row of an order. Its kind is rental, sub-rental, sale, service (such as delivery or labour) or fee (such as a late fee) | |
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
| Chargeable days | The days of a rental that count for its price | days counted |
| Billing factor | How many day rates a rental costs: 3 for a week in a "3-day week" | billed days |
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
| Line | type, model or kit, quantity, unit rate, billing factor (of a kit priced as the sum of its components: a day rate and a factor for each of them), discount, share of the order discount, tax, source (own stock or sub-rental) | has allocations |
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
- `cleared`: inspected and back in stock. Availability does not wait for this step: a unit that came back counts as free from the end of its buffer on (open †, section 4, late returns).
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
4. **Reality overrides plan.** An early return frees stock when its buffer is over: the buffer stands for the clearing †. A late return extends the blocked window to "now plus buffer" and may then collide with other reservations. That is a shortage only when the number of free units falls below zero.
5. **Unavailable stock.** Quarantined, in-repair, lost and written-off assets are excluded. An asset with an overdue *mandatory* inspection cannot be allocated, prepped or checked out; an overdue *advisory* inspection only warns.
6. **Kits.** A virtual kit's availability is the minimum over its components of `available ÷ quantity per kit`. A fixed kit is an asset in its own right, and its contents are not separately rentable while it is intact.
7. **Accessories.** Mandatory accessories are reserved with their parent and cannot be reduced below the rule's quantity.
8. **Overbooking policy.** Per tenant: *prevent* (the default) or *allow with warning*. A model may set a shortage limit: it may be overbooked by at most that many units, under either policy †. It is meant for items the house can always source.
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
| A and B; a customer has A all week, and on Wed 00:00 its mandatory inspection becomes overdue | All week | 1 † | The whole time because of the booking, and from Wed 00:00 on because of the inspection too: two reasons, and one unit less |
| B; a customer is late with a unit of a supplier, whose sub-rental ended on Wed 10:00 | From Wed 10:00 | 1 | The whole time, and the booking is not a reason: that customer has none of the units of this stock. The same holds for a unit of another location |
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
| A and B; a customer has A from 00:00 to 10:00, and at 05:00 its mandatory inspection becomes overdue | 06:00 to 09:00 | 1 | 1 | B. The customer has A already, so the booking needs no other † |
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
- An order that is being changed is asked about without its own windows, but with the assets that its customer has got. A quote that becomes an order is asked about without its hold.
- A line of which some units are back, or are not out yet, is split.
- A quarantine and a repair are passed without an end. A unit that is cleared is left out.
- Assets that a customer has got are named as handed over, also when they are back at the end of the rental. The order needs no other in their place, so one that is not for rent any more is missing once. If an asset is not named, the code takes two units away: too few are offered, never too many.
- An asset that came back and has to be replaced is no longer named as handed over. Neither is one that has gone out again, with another order or in another line of the same one, for example when a unit that came back early goes out as the replacement. Two orders or lines that have the same asset at once are refused, where both touch the period asked about.
- A transfer has no end either. The way back is another transfer. Two transfers of one asset at the same instant are refused.
- An order keeps the times that were agreed, whatever happens. Beside them it says when its units went out, and when they came back, as soon as that has happened. Nobody moves its start or its end at the handover or at the return. What an early pickup or a late return costs is a matter of the price. An order that does not say that its units are out seems to end as agreed, and its units are offered from then on, although the customer has them. Only an order can have units out: a hold expires, and then nobody would know about them.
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

### Kits and accessories: worked examples

As `demand.ts` in `packages/domain` calculates it. Each row is a test. The lines of an order are first added up for each model, and only then compared with the stock. Line by line, each could fit while all of them together do not.

The house has 4 cameras and 7 lenses. The virtual kit is 1 camera and 3 lenses.

| What happens | Result |
|---|---|
| How many kits? | 2: the lenses are the scarcest component, 7 ÷ 3 |
| An order of 2 kits and 3 loose lenses | It needs 2 cameras and 9 lenses. The lenses are 2 short, although 6 and 3 would each fit |
| How many kits beside 3 loose lenses in the same order? | 1: 4 lenses are left |
| 1 of this kit, and 2 of another with 2 lights and 1 lens | 1 camera, 5 lenses, 4 lights |
| Another lens is put into the kit in place of the 3 | The order needs that one, and none of the 3 |
| 9 lenses, and 3 of the 4 cameras are booked for some hours of the rental | 1 kit: the camera is the scarcest, in those hours, because of that booking |
| Another house has 1 camera and 1 lens, and its kit is one of each. A lens needs 4 hours of cleaning after a rental, a camera none, and the next booking of both starts 2 hours after this one | No kit, because of the lens: each component has the buffer of its model |
| 2 of 3 lenses are in a fixed kit | 1 lens can be rented alone. The fixed kit counts as one unit of its own |
| Another house has 1 camera and no lens, and its kit is one of each. For a rental of 48 hours, a supplier sends 2 lenses until hour 24, and another one 2 others from then on | 1 kit, and none that can keep all its units †: the camera is the scarcest, and the lens has to be changed on the way |
| The same, and the house has 1 lens of its own | 1 kit, which can keep all its units. Beside 1 loose lens in the same order, again none: the other lines come first |

An order of 2 cameras. The rule of the accessory says 2 batteries for each camera †:

| Accessory rule | Nobody chose | 1 asked for | Removed | More asked for |
|---|---|---|---|---|
| Mandatory | 4 | 4 | 4 | 6 asked for, 6 needed |
| Default | 4 | 1 | none | 6 asked for, 6 needed |
| Optional | none | 1 | none | 3 asked for, 3 needed |

**† Open until the owner confirms:**

- Staff get a warning when an order wants more kits than can keep all their units. `availableThroughout` is that number, over all components and not only over the scarcest. It counts as if the other lines of the order had got the units that stay. Which component has to be changed is in the answer for the lines of the order.
- The quantity of an accessory rule is for each unit of the parent.
- An accessory rule names another model (section 2). So the catalogue has to refuse a model as its own accessory when the rule is saved: whoever needs two lights rents two. The functions here do not check it, and in a kit such a light would count as its own accessory.
- Accessory rules go one level down from what the customer rents. A component of a kit is rented, and an accessory is not. So for a kit with a battery as a component, `missingAccessories` lists the charger that a battery needs. For a camera with a battery as its accessory, it does not, and no charger is added.
- Nothing is added to a virtual kit without a word. When a component is swapped in and its mandatory accessory is not in the kit, `missingAccessories` lists what is missing, for a kit as for a line with a model. Whoever saves a kit or confirms a line has to call it and ask; nothing calls it yet. Rule 7 says that such an accessory is reserved with its parent. For a kit that is so only once somebody has put it in, and the number of kits does not know it. An example: a camera needs 2 batteries, and the kit is 1 camera. The house has 4 cameras and 2 batteries. The answer is 4 kits, and 8 batteries are listed as missing.
- A fixed kit has no accessories: what belongs to it is in its case. So nobody is told when a part needs something that is not there. An example: a camera must have a battery, and the case has the camera and no battery. `missingAccessories` lists nothing.
- What somebody chose of an accessory is a number for the whole line. It does not follow a later change of the line's quantity, except that a mandatory accessory never falls below its rule. An example: 2 cameras with a default of 2 batteries each, and somebody has confirmed the 4 batteries as a choice. The line grows to 4 cameras. It keeps 4 batteries, where the rule alone says 8.
- Default and optional accessories of the other lines take units from the kits, although they can be removed. An example: of 7 lenses, another line has 2 as a default accessory. The house can offer 1 kit with 3 lenses. Without that accessory it is 2.
- When a part of a fixed kit goes into repair or quarantine, or is overdue for its mandatory inspection, the whole kit is not for rent until the part is back or replaced, or the kit is taken apart. The code sees the case as one asset, so this rests on the caller: it has to pass the repair for the kit, and not only for the part. An example: the camera of a case is in repair. When that is passed for the camera only, the case is still offered.

### Overbooking: worked examples

As `overbooking.ts` in `packages/domain` decides it, for each line of an order. Each row is a test. *Short* counts everything the item lacks, with the order and with what was promised before it.

| Policy of the tenant | May be overbooked by at most | Needed, and available | The line |
|---|---|---|---|
| Any | Any | 2, and 2 | Is confirmed |
| Prevent | No limit set | 3, and 2 | Is refused |
| Prevent | 1 | 3, and 2 | Is confirmed with a shortage of 1, which staff must resolve |
| Prevent | 1 | 4, and 2 | Is refused: 2 short |
| Prevent | 1 | 1, and −1 | Is refused: 2 short, one of them from before |
| Allow with warning | No limit set | 6, and 2 | Is confirmed with a shortage of 4 |
| Allow with warning | 1 | 6, and 2 | Is refused †: 4 short |
| Any | Any | 2, and 5, but one rental can keep only 1 all the time | Is confirmed, with a warning to staff that 1 is missing |

A line that needs several models gets the worst answer of them †: a kit whose camera is refused is refused, although its lenses may be short. A model that is short is a reason for every line that needs it, so two lines that share the last unit are both refused †.

| Lines of the order | Available | Result † |
|---|---|---|
| 1 lens with 3 filters, a default or optional accessory | 1 lens, 1 filter | The lens is confirmed. The filters have a decision of their own, and are refused: 2 short |
| The same, and the filters are mandatory | 1 lens, 1 filter | The line is refused |
| 1 lens with a light as a default accessory, and a line of 1 light | 1 lens, 1 light | Both lines are confirmed, and the accessory is refused: it takes no unit from what a line cannot do without |

A change of an order that is confirmed already may leave a shortage as large as it was, at the moments that the order blocked before †. With more units of a model than before, and at every other moment, it is decided like a new order. This right is only for an order that is confirmed and holds stock. It is passed with its lines and its rental as they are stored, not with the new ones. A request or a quote is decided like a new order: when somebody else has the only lens, a request for 2 is refused, whatever it asked for before. *Free* is without the order itself:

| Before | After, on the same days | Free | Result |
|---|---|---|---|
| 2 | 1 | 0 | Confirmed with a shortage of 1. It was 2 |
| 1 | 2 | 0 | Refused: 2 short, and it was 1 |
| Line A has 2 | A has 2, and a new line B has 1 | 2 | A is confirmed, because it needs no more than before. B is refused |
| A has 2, B has 1 | A has 1, B has 2 | 0 | Both are confirmed with a shortage, which is as large as before |
| A has 1 camera with a lens as a default accessory, B has 1 lens | The same, and B has 2 lenses | 2 lenses | Both lines are confirmed. The accessory of A is refused, 1 short: what lines cannot do without counts in full |
| 1 camera with 3 lenses as an optional accessory | 3 lenses, with 1 more as an optional accessory | 3 lenses | The line is confirmed. The accessory is refused, 1 short |

Now the days change. The house has 1 lens. Others have booked it on days 1 and 2, and on days 6 to 10. The tenant prevents overbooking:

| Before | After | Result |
|---|---|---|
| 1 lens on days 1 to 4, short on days 1 and 2 | Days 1 to 3 | Confirmed with the shortage that it had |
| The same | Days 1 to 5 | Confirmed with the shortage that it had: day 5 is free |
| The same | Extended to days 1 to 10 | Refused: it would be short on days 6 to 10 too |
| The same | Moved to days 6 to 9 | Refused: these days are full, and the old shortage was on others |
| 1 lens on days 3 to 5, which are free | Moved to days 6 to 8 | Refused |

The customer of a running order has some assets already, and needs no other for one that may not go out any more. The hours that are over need nothing. An order for 1 lens has had L1 since day 1. The tenant prevents overbooking:

| The house | Today | The order is now | Result |
|---|---|---|---|
| L1, whose inspection is overdue since day 3 | Day 3 | As it was, days 1 to 4 | Confirmed. L1 is with the customer |
| The same, and L2 | Day 3 | 2 lenses | Confirmed with L1 and L2 |
| L1, overdue since day 3 | Day 3 | Extended to days 1 to 5 | Confirmed †: nobody can inspect L1 before it is back |
| L1, overdue since day 3, and another order has a lens on days 5 and 6 | Day 3 | Extended to days 1 to 5 | Refused, 1 short |
| L1 from a supplier until the end of day 3 | Day 3 | As it was, days 1 to 4 | Confirmed: the customer has it |
| The same | Day 3 | Extended to days 1 to 5 | Refused, 1 short: on day 5 the house has no lens to give |
| L1, which goes to another location after day 4 | Day 3 | Extended to days 1 to 5 | Refused, 1 short |
| L1 and L2. Another order had L2 on days 1 and 2 | Day 3 | 2 lenses, days 1 to 10 | Confirmed: what is over needs no unit |
| L1 | Day 5 | As it was, days 1 to 4 | An error: nothing is left of it. An order that is late is asked about with the end that is expected now |

**† Open until the owner confirms:**

- A customer who has an asset can keep it longer when it is in quarantine, in repair or overdue for its inspection. The rule only says that such an asset cannot be checked out. The alternative is to refuse the longer rental, so that the asset comes back in time.
- A limit counts under both policies. A tenant that prevents overbooking allows that many units of the model. For a tenant that allows overbooking, a model with a limit is stricter than one without.
- A change may keep a shortage that the order had, as large as it was and at the moments that the order blocked before. For every other moment the policy applies as for a new order.
- What a line cannot do without is never refused because of another line, as long as it needs no more than before and the days stay the same. A default or optional accessory has no such right: it can lose its unit to a line that now needs more.
- A line that needs several models gets the worst answer of them. A kit is refused for one lens that is missing, and staff have to take the lens out of it to rent the rest.
- A default or optional accessory that is short does not refuse its line. Lines come first, and such accessories get what is left. So an order can be confirmed without the batteries that were asked for, and somebody has to tell the customer.
- Two lines that share a short model are both refused. The code does not choose between them. Each of them alone would fit.
- A quote without a hold can be accepted when the stock is gone. Recommended: under *prevent* no order is created, staff are told, and a new revision is offered. No code does so yet.

### Late returns: worked examples

As `late-return.ts` in `packages/domain` calculates it (rule 4). Each row is a test. An order keeps its agreed times, and beside them the real ones †. It blocks its units from the agreed start, or from the real pickup if that was earlier. While the units are out, it blocks them until now plus the buffer, or until the agreed end plus the buffer if that is later. Once they are back, it blocks them until the real return plus the buffer, earlier or later than agreed. An order for 1 unit is due back on Mon 10:00, and the buffer after a rental is 4 hours:

| Now, and the unit is still out | Late | Blocked until |
|---|---|---|
| Mon 09:00 | No | Mon 14:00 |
| Mon 10:00 | No †: it is late from the next moment on | Mon 14:00 |
| Mon 15:00 | Yes | Mon 19:00 |
| Mon 15:00, with no buffer | Yes | Just after Mon 15:00: what is out now is not here now |

The same order for 1 unit, once it is back:

| Came back | Now | Blocked until | Available now |
|---|---|---|---|
| Mon 15:00, late | Mon 15:01 | Mon 19:00 † | 0: the unit is being cleaned |
| The same | Mon 19:00 | Mon 19:00 | 1 |
| Mon 08:30, early | Mon 09:00 | Mon 12:30 | 0 |
| The same | Mon 12:30 | Mon 12:30 | 1 |

Units can also go out before their order was to start. There is 1 unit and no buffer. It is Mon 15:00, and the units of an order from Tue 09:00 to Tue 17:00 were picked up on Mon 14:00:

| Asked for | Available | Why |
|---|---|---|
| Mon 15:00 to 17:00 | 0 † | The customer has the unit, whatever the plan says |
| From Tue 17:00 | 1 | The end is as planned |

What a late unit collides with. The order is the same, and it is Mon 15:00 unless the row says otherwise:

| Stock | Other bookings | Collides with |
|---|---|---|
| 1 unit | One from Mon 19:00 | Nothing: the unit can be back and ready by then |
| 1 unit, and it is Mon 15:01 | One from Mon 19:00 | That booking, from 19:00, 1 short |
| 1 unit, no buffer | One from Mon 15:00 | That booking, from 15:00, 1 short |
| 2 units | One from Mon 18:00 | Nothing: the other unit is free |
| 2 units | One from Mon 17:00, one from Mon 18:00 | Both, from 18:00, 1 short. The code does not choose between them † |
| 1 unit | One from Mon 17:00, one from Mon 18:00 | Both, the first from 17:00. At the worst moment 2 are short |
| 3 units; 3 were rented and 1 is back and ready | One for 2 units from Mon 18:00 | That booking, 1 short |
| 1 unit, and it is Wed 15:00 | One on Tue, one from Tue 09:00 to Thu 17:00 | The second one, from now on: its customer is waiting. What is over is not listed |
| 1 unit, and it is Mon 12:30 | One from Mon 08:00 to 09:30, which never got the unit | Nothing: both were promised the unit, and that is no matter of a late return |
| 1 unit, and it is Mon 12:30 | One from Mon 08:00 to 11:00, which is back and being cleaned until 15:00 | Nothing: nobody waits for that unit |
| Assets A and B, A is late | One from Mon 18:00 that is allocated to A | No shortage, but that booking needs another asset |
| Assets A and B, A is late, and its mandatory inspection became overdue on Mon 12:00 | One from Mon 18:00 | Nothing: A is missing once, and B is free |

**† Open until the owner confirms:**

- What was agreed and what happened are two things. The agreed times stay as they are, and the units are blocked by the real ones. The alternative is to change the order at the handover and at the return. Then nobody could tell any more whether a unit was promised twice or came back late.
- A return at the agreed time is not late.
- An order that is out blocks its units from now on, also before its planned start. A unit that is with a customer is never offered.
- Only an order can be out. A hold and lines that the customer has not accepted yet cannot: they expire, and from then on the units would count as here. So what a customer takes away has to be an order first.
- The rule says "now plus buffer". So a time that the customer promises on the phone changes nothing. To record a promised time, staff change the end of the order, and that runs through the overbooking decision like any change. The alternative is to block the units until the promised time plus the buffer, when that is later.
- A hold and lines that the customer has not accepted yet are listed like orders.
- When several bookings share the shortage, all of them are listed. Staff decide who gets the units.
- An order that is out counts until its units are back, also when that takes weeks. When a unit counts as lost is a separate question: section 3 calls it `missing` once the return is finalised without it, and section 5 charges its replacement value after a set number of days. Neither says when the code stops to expect it.
- The buffer stands for the clearing. A unit that came back is free from the end of its buffer on, also when nobody has cleared it by then. One that came back with a fault goes into quarantine, and that takes it away. The alternative is to free the unit when it is cleared.

### Rental periods: worked examples

What the rules above mean for days and times, as `rental-period.ts` and `zoned-time.ts` in `packages/domain` calculate it. Each row is a test. All times are those of the tenant's time zone (rule 11), whoever looks at them. The clocks in Los Angeles go forward on 8 March 2026 and back on 1 November 2026; in Dubai they never change.

**†** marks a reading that no rule here settles. The code follows the table until the owner has decided. What happens to a time that a change of the clock skips or repeats, and that a buffer is time that passes, are decisions of DEC-58.

| Where | Pickup | Return | Passes | Calendar days it touches | Periods of 24 hours begun |
|---|---|---|---|---|---|
| Los Angeles, clocks go forward | Sat 7 Mar 10:00 | Mon 9 Mar 10:00 | 47 h | 3: 7, 8, 9 Mar | 2 |
| Los Angeles, a day of 23 hours in it | Sat 7 Mar 23:30 | Mon 9 Mar 00:15 | 23 h 45 min | 3: 7, 8, 9 Mar | 2: the second begins on Sun 8 Mar 23:30 (DEC-60) |
| Los Angeles, clocks go back | Sat 31 Oct 10:00 | Mon 2 Nov 10:00 | 49 h | 3: 31 Oct, 1, 2 Nov | 2: from 10:00 to 10:00 is one, also with 25 hours (DEC-60) |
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

A price is computed from the rental period and the tenant's rules. Inputs and outputs are stored on the line, so a quote never changes silently.

```
rental line       = day rate × billing factor(period) × units     (rental, sub-rental)
other line        = price × quantity                              (sale, service, fee)
order before tax  = Σ lines − line discounts − order discount + damage waiver
order total       = order before tax + Σ tax of each line and of the waiver
```

On 2026-12-27 the owner answered 19 questions about these rules, D1 to D19 (DEC-60), and nothing more. A rule names the answers that it rests on. **†** marks what no answer covers: the code follows it provisionally until the owner confirms it. The list is at the end of the section. Four details have neither a number nor a †, because they follow from what this section said before the 19 questions: tax is on the amount after discounts, sales, services and fees carry no waiver, exactly at the ceiling is allowed, and the lower price of the weekend rule is taken for each line.

A *rental line* is a line for rented gear, of own stock (rental) or of another house (sub-rental). Delivery and labour are services.

### What a house can set

| Setting | Model | Typical values seen in the market |
|---|---|---|
| Day rule | Calendar days with a cut-off time for the return, or periods of 24 hours | Cut-off at 10:00 |
| Factor table | The billing factor for 1 to 7 chargeable days; several tables per tenant, assignable per category or model | A week billed as 3 day rates at some houses ("3-day week"), 4 at others |
| Weekend rule | Optional: Friday afternoon to Monday morning bills a set number of days | 1 day, or 1.5 |
| Discounts | Per line and per order, percentage or amount, with a permission-gated ceiling and a reason | No reliable market figure found |
| Customer terms | Rate-card and discount overrides per customer | |
| Kit price | For each kit: the sum of its components, or a kit rate of its own | |
| Damage waiver | Percentage of rental charges with a deductible, applied when no verified COI covers the order; never covers theft or loss unless the tenant says so | One house charges 15 % of rental with a $2,500 deductible; others cap liability at 10 % of replacement cost |
| Deposit | Fixed amount, percentage of replacement value, or the COI deductible | From a small minimum up to full replacement value |
| Late fee | A day rate for each late day, without a cap †; replacement value after a set number of days unreturned | |
| Cancellation | One limit before pickup: free until then, and a fee after it. Several tiers by notice period are left out of the first version † | Free until 24 hours before, then one day rate or more |
| Tax | A rate for each kind of line and for the waiver; a location may have rates of its own †. Customers with a verified exemption certificate pay none | |

### Rules

In the order in which they apply:

1. **Chargeable days, by the calendar** (D1, D2). Every calendar day of the rental counts, also the day of pickup, however late the pickup is. The day of the return counts only when the gear comes back after the cut-off time. That is a moment and not what the clock shows: when the clocks go back, the clock can show an earlier time again although the cut-off time has passed †.
2. **Chargeable days, by periods of 24 hours** (D9). Each period that has begun counts. From a time on the clock to the same time on the next day is one period, also when the clocks change in that night and 23 or 25 hours pass. A time that the clock skips or shows twice on the next day is read as in DEC-58 †.
3. **At least one day** (D18). There is no price for half a day. Gear that is picked up and brought back on one morning, before the cut-off time, is one day.
4. **Billing factor** (D4, D5). The table gives the factor for up to 7 chargeable days. A longer rental is billed as its full weeks, each at the factor of 7 days, and the days that remain start again at the top of the table. There is no price of its own for a month: staff give a discount.
5. **A part of a week never costs more than the week,** whatever the table says (D3).
6. **Weekend rule** (D6, D7). It applies to a rental that is picked up on Friday from the set time on, which is a moment like the cut-off time †, on Saturday or on Sunday. Its days up to Sunday are billed together at the factor of the weekend, also when the gear comes back before Monday. Days from Monday on start at the top of the table. Each line is billed at the lower of this and rule 4, and in a kit that is priced as the sum of its components, each component †. A weekend in the middle of a longer rental changes nothing. The weekend ends at the cut-off time on Monday †, is Saturday and Sunday for every house †, and the rule goes with calendar days only †.
7. **Lines** †. Only rental lines are multiplied by the billing factor. Sales, services and fees have a plain price. Each fee is a line of its own. A kit is one line. With a rate of its own, it uses the standard factor table of the house. As the sum of its components, each component is priced by itself with its own table, for all its units, and the prices are added.
8. **Discounts** (D10, D12). The discounts of the lines come first. A discount that is an amount is for the whole line, with all its units, and not for each unit †. The order discount is a percentage of what is then left of the rental lines, or an amount. Other lines can have only a discount of their own. The order discount is shared among the rental lines in proportion to what is left of each †. The shares add up to it exactly: each is rounded down to the minor unit, and the units left over go, one each, to the lines that lost the largest part of a unit. Among equals, a unit goes to the line with the larger amount left, and only then to the first †. The shares are stored on the lines. Tax is calculated from the stored shares, and never from a new division †. A discount that is more than what it is taken from is refused †.
9. **Ceiling** (D11). All discounts together must not be above the tenant's ceiling. Exactly at the ceiling is allowed. Above it, the permission for it is needed (section 7). It is judged on the rental lines: their own discounts and the order discount, against their price before any discount †. An order is above it only when two sums are: that of the discounts as the document shows them, and that of the discounts before they are rounded †. So 20 % is never more than 20 %, and what the document shows as 20 % is not either. Discounts on other lines are not judged yet, which is a known gap †.
10. **Damage waiver** (D13, D14). The percentage is taken from the rental lines after all discounts, with those of sub-rented gear. Sales, services and fees carry none.
11. **Tax** (D15, D16). Prices are shown without tax, and tax has a line of its own †. It is calculated for each line and for the waiver, on the amount after discounts.
12. **Rounding** (D16, D17). Each amount is rounded once, to the minor unit, when it is calculated: the price of a line for all its units together †, or that of each component when a kit is priced as their sum †, each discount, the waiver, and the tax of each line. A discount is rounded first and then subtracted †. An exact half goes to the even neighbour, but for tax it goes up. Totals are sums of rounded amounts and are never rounded again.
13. **Deposit** †. It is not part of the price. It is held, and released or captured (section 3).
14. **Late return** (D8). Each late day costs the full day rate for each unit, on top of the agreed price. The late days are the chargeable days up to the real return minus those of the agreed period, both counted from the agreed pickup with the same day rule and cut-off time, and never below zero †. So a day that is paid already is not charged twice. The day rate is the one before discounts, the fee has no cap and carries no waiver †. After the set number of days, the replacement value takes the place of the late fees †. A rental that staff extend in time is not late: it is priced again as one longer rental †.
15. **Cancellation** (D19). In the last 24 hours before pickup, the fee is one day rate for each unit. There is one limit and no tiers †. The 24 hours are time that passes and not time on the clock, like a buffer †. The fee is never more than the price of the rental †.

### The two demo houses

| | Northlight, Los Angeles | Sahra, Dubai |
|---|---|---|
| Currency | USD | AED |
| Day rule | Calendar days, cut-off 10:00 † | Periods of 24 hours † |
| Factors for 1, 2, 3, 4, 5, 6 and 7 days | 1, 2, 3, 3, 3, 3, 3 † | 1, 2, 3, 4, 4, 4, 4 † |
| Weekend rule | From Friday 15:00, with a factor of 1 † | None † |
| Damage waiver | 15 % † | None in the examples |
| Tax | 10.25 % on rental lines, sales, the waiver and late fees; none on services †. That the waiver is taxed is D15 | 5 % on every line † |
| Discount ceiling | 20 % † | 20 % † |
| Deposit | $2,500 † | None in the examples |

10.25 % is the general rate of sales tax in Los Angeles County since 1 October 2026.

### Pricing: worked examples

Each row of the first table is a test of the same name, as `billing-factor.ts` in `packages/domain` calculates it. So is each row of the second table but the last two, for the amount before tax, and each example of discounts below it, as `line-price.ts` and `discount.ts` calculate them. Tax, the waiver and the last table become tests when their rules are written. A cent stands for the minor unit of the currency: in one without decimals, such as the yen, a unit that is left over is a whole yen. All dates are in 2027. The clocks in Los Angeles go back on 7 November 2027.

| Days and billing factor | House | Pickup | Return | Chargeable days | Billing factor |
|---|---|---|---|---|---|
| One day | Northlight | Tue 12 Jan 09:00 | Wed 13 Jan 10:00 | 1: the gear is back by the cut-off time | 1 |
| One day, back a minute too late | Northlight | Tue 12 Jan 09:00 | Wed 13 Jan 10:01 | 2 | 2 |
| Two days, picked up in the afternoon | Northlight | Mon 11 Jan 16:00 | Wed 13 Jan 10:00 | 2: the day of pickup counts | 2 |
| Picked up and back on one morning | Northlight | Thu 14 Jan 08:00 | Thu 14 Jan 09:30 | 1: the minimum | 1 |
| Back at midnight | Northlight | Thu 14 Jan 09:00 | Sat 16 Jan 00:00 | 2: Friday counts in full, Saturday has not begun | 2 |
| Four hours | Sahra | Thu 14 Jan 10:00 | Thu 14 Jan 14:00 | 1: the minimum | 1 |
| A week in a three-day week | Northlight | Mon 25 Jan 09:00 | Mon 1 Feb 10:00 | 7 | 3 |
| A week in a four-day week | Sahra | Mon 25 Jan 10:00 | Mon 1 Feb 10:00 | 7 | 4 |
| A week and a minute | Sahra | Mon 25 Jan 10:00 | Mon 1 Feb 10:01 | 8 | 5: 4 + 1 |
| Six days | Northlight | Mon 25 Jan 09:00 | Sat 30 Jan 12:00 | 6 | 3: as much as a week |
| Six days in a table that asks 6 for them | Northlight, with the factors 1, 2, 3, 4, 5, 6, 3 | Mon 25 Jan 09:00 | Sat 30 Jan 12:00 | 6 | 3: never more than the week |
| Eight days | Northlight | Mon 25 Jan 09:00 | Tue 2 Feb 10:00 | 8 | 4: 3 + 1 |
| Two weeks and three days | Sahra | Mon 11 Jan 10:00 | Thu 28 Jan 10:00 | 17 | 11: 4 + 4 + 3 |
| A month | Northlight | Mon 1 Feb 09:00 | Wed 3 Mar 10:00 | 30 | 14: 4 × 3 + 2 |
| Six weeks and two days | Northlight | Mon 4 Jan 09:00 | Wed 17 Feb 10:00 | 44 | 20: 6 × 3 + 2 |
| A weekend | Northlight | Fri 22 Jan 16:00 | Mon 25 Jan 10:00 | 3 | 1: the table gives 3 |
| A weekend, back on Saturday | Northlight | Fri 22 Jan 16:00 | Sat 23 Jan 12:00 | 2 | 1: no more than for the whole weekend |
| A weekend, picked up on Friday morning | Northlight | Fri 22 Jan 09:00 | Mon 25 Jan 10:00 | 3 | 3: the weekend rule begins at 15:00 |
| A weekend from Saturday, and one weekday | Northlight | Sat 23 Jan 10:00 | Tue 26 Jan 10:00 | 3 | 2: 1 + 1. The table gives 3 |
| The same weekend without a weekend rule | Sahra | Fri 22 Jan 16:00 | Mon 25 Jan 10:00 | 3: the third period has begun | 3 |
| A weekend and one weekday | Northlight | Fri 22 Jan 16:00 | Tue 26 Jan 10:00 | 4 | 2: 1 + 1. The table gives 3 |
| A weekend and two weekdays | Northlight | Fri 22 Jan 16:00 | Wed 27 Jan 10:00 | 5 | 3: 1 + 2, and as much by the table |
| A weekend and a week | Northlight | Fri 22 Jan 16:00 | Mon 1 Feb 10:00 | 10 | 4: 1 + 3. The table gives 6 |
| A weekend that costs 1.5 days | Northlight, with that factor | Fri 22 Jan 16:00 | Mon 25 Jan 10:00 | 3 | 1.5 |
| The week in which the clocks go back | Northlight | Mon 1 Nov 10:00 | Mon 8 Nov 10:00 | 7 | 3 |
| The same week in periods of 24 hours | Los Angeles, with the day rule of Sahra and the factors of Northlight | Mon 1 Nov 10:00 | Mon 8 Nov 10:00 | 7, although 169 hours pass | 3 |
| Back after a cut-off time that the clock shows twice † | Northlight, with the cut-off 01:30 | Fri 5 Nov 09:00 | Sun 7 Nov 01:20, the second one | 3: the first 01:30 is the cut-off, and it is over | 3 |

| Lines | Calculation | Before tax | Tax | Total |
|---|---|---|---|---|
| A camera for one day | Northlight: $600 × 1 | $600.00 | $61.50 | $661.50 |
| A lens set for two days | Northlight: $400 × 2 | $800.00 | $82.00 | $882.00 |
| A camera for a week, three-day week | Northlight: $600 × 3 | $1,800.00 | $184.50 | $1,984.50 |
| A camera for a week, four-day week | Sahra: AED 1,800 × 4 | AED 7,200.00 | AED 360.00 | AED 7,560.00 |
| A camera for eight days | Northlight: $600 × 4 | $2,400.00 | $246.00 | $2,646.00 |
| A light for two weeks and three days | Sahra: AED 300 × 11 | AED 3,300.00 | AED 165.00 | AED 3,465.00 |
| A lens set for a month | Northlight: $400 × 14 | $5,600.00 | $574.00 | $6,174.00 |
| A tripod for six weeks and two days | Northlight: $60 × 20 | $1,200.00 | $123.00 | $1,323.00 |
| A camera for a weekend without a weekend rule | Sahra: AED 1,800 × 3 | AED 5,400.00 | AED 270.00 | AED 5,670.00 |
| A lens for four hours | Sahra: AED 900 × 1 | AED 900.00 | AED 45.00 | AED 945.00 |
| Five light stands with a discount that ends in half a fils | Sahra, three days: AED 45 × 3 × 5 = 675.00. 7.5 % of it is 50.625, rounded to the even 50.62 | AED 624.38 | AED 31.22 | AED 655.60 |
| A kit with a rate of its own | Northlight, two days: $880 × 2 | $1,760.00 | $180.40 | $1,940.40 |
| The same kit as the sum of its parts | Camera $600, lens $240, tripod $60, two panels at $80: $1,060 × 2 | $2,120.00 | $217.30 | $2,337.30 |
| A kit for a week, as the sum of parts with two factor tables † | Northlight: a camera at $600 with the standard table, and a crane at $240 with a table of 4 for the week: $600 × 3 + $240 × 4 | $2,760.00 | $282.90 | $3,042.90 |
| The same kit for a week, with a rate of its own † | $760 × 3, by the standard table | $2,280.00 | $233.70 | $2,513.70 |
| A kit whose parts each end in half a cent † | Northlight, a weekend with the factor 1.5: $33.33 × 1.5 = 49.995 and $33.37 × 1.5 = 50.055, rounded to 50.00 and 50.06. Rounded once, it would be 100.05 | $100.06 | $10.26 | $110.32 |
| A kit for a weekend, each part at its lower price † | Northlight, with a weekend factor of 1.5. Two parts at $100: one with a table of 1.2 for three days, the other with 3. The first costs 1.2 by its table, the second 1.5 for the weekend. One choice for the whole line would give $300.00 | $270.00 | $27.68 | $297.68 |
| Three units whose price ends in half a cent † | Northlight, a weekend with the factor 1.5: $33.33 × 1.5 × 3 = 149.985, rounded to the even 149.98. Rounded for each unit, it would be 150.00 | $149.98 | $15.37 | $165.35 |
| A line discount that goes up to the even neighbour | Northlight, one day: $33.35, less 10 %, which is 3.335, rounded to the even 3.34 | $30.01 | $3.08 | $33.09 |
| A sale with a discount of its own | Northlight: four rolls of tape, $24 × 4 = $96.00, less 25 % | $72.00 | $7.38 | $79.38 |
| A customer with a verified exemption | Northlight: a camera for one day, $600 × 1 | $600.00 | $0.00 | $600.00 |
| A location with a rate of its own † | Northlight, a location with 11 %: a camera for one day, $600 × 1 | $600.00 | $66.00 | $666.00 |

**Discounts that reach the ceiling.** Northlight, two days: a slider at $500 a day with a line discount of 20 %, five panels at $80 a day each, and an order discount of 10 %.

| Step | Amount |
|---|---|
| Slider: $500 × 2, less 20 % | $1,000.00 − $200.00 = $800.00 |
| Panels: $80 × 2 × 5 | $800.00 |
| Order discount: 10 % of the $1,600.00 that are left | $160.00, so $80.00 on each line |
| All discounts, of $1,800.00 | $360.00 = 20 %. Allowed. One cent more is above the ceiling |
| Tax: 10.25 % of $720.00, twice | $73.80 + $73.80 = $147.60 |
| Total | $1,440.00 + $147.60 = $1,587.60 |

**An order discount as an amount.** Northlight, one day: a camera at $600 and a lens set at $400, and $50.00 off the order. The shares are $30.00 and $20.00, so $570.00 and $380.00 are left. With tax of $58.43 and $38.95, the total is $1,047.38.

**An amount off a line of five units †.** Northlight, one day: five panels at $80, and $10.00 off the line. That is $10.00 off $400.00, so $390.00 are left. $10.00 for each panel would be entered as $50.00.

**Shares with a cent left over †.** Northlight, one day: three different lines of $33.35 each, and an order discount of 10 %. It is 10 % of $100.05, which is 10.005, rounded to the even $10.00. A third of it is 3.33 and a third of a cent, so the shares are $3.34, $3.33 and $3.33.

**A cent left over between lines of different amounts †.** Northlight, one day: a stand at $5.00, a light at $15.00, and an order discount of 12.5 %, which is $2.50. The exact shares are 0.625 and 1.875, so both lines lose half a cent. The cent goes to the light, whichever line stands first: $0.62 and $1.88. If it went to the first line, the tax would be $1.79 or $1.80, depending on which one that is.

**A ceiling that a delivery does not lift †.** Northlight: a rental for $1,000.00 with a line discount of 25 %, and a delivery for $1,000.00. The discount is 25 % of the rental lines, so it is above the ceiling of 20 % and needs the permission. Of the whole order it would be 12.5 %.

**A ceiling and a discount that is rounded up †.** Northlight: a rental for $33.33 with a line discount of 20 %. The discount is 6.666, rounded to $6.67. It is still 20 %, so it does not need the permission. The same $6.67 as an amount is a little more than 20 % and needs it.

**An amount that makes the discounts exactly 20 % on the document †.** Northlight: a rental for $33.25 with a line discount of 10 %, which is 3.325, rounded to $3.32, and $3.33 off the order. The document shows $6.65, which is exactly 20 %, so it does not need the permission, although 3.325 and 3.33 are 6.655. One cent more needs it.

**A ceiling of 100 % and all of the price given away †.** A rental for $33.33 with a line discount of 10 %, which is 3.333, rounded to $3.33, and the $30.00 that are left off the order. Nothing is left. No order that has a price is ever above a ceiling of 100 %.

**An order whose lines have different factor tables.** Northlight, for a week: a camera at $600 with the standard table for $1,800.00, a crane at $400 with a table of 4 for the week for $1,600.00, and an order discount of 10 %. The discount is $340.00, with shares of $180.00 and $160.00, so $3,060.00 are left before tax.

**A mixed order with a waiver.** Northlight, two days. There is no COI, and the order discount is 10 %.

| Line | Price | Order discount | Waiver of 15 % on | Tax of 10.25 % |
|---|---|---|---|---|
| Camera, $600 × 2 | $1,200.00 | $120.00 | $1,080.00 | $110.70 |
| Sub-rented crane, $400 × 2 | $800.00 | $80.00 | $720.00 | $73.80 |
| Four rolls of tape, sold, $24 × 4 | $96.00 | — | — | $9.84 |
| Delivery, a service | $120.00 | — | — | — |
| Camera assistant, a service | $480.00 | — | — | — |
| Damage waiver, 15 % of $1,800.00 | $270.00 | — | — | $27.68 |
| Total: $2,766.00 + $222.02 = **$2,988.02** | $2,966.00 | $200.00 | $1,800.00 | $222.02 |

A deposit of $2,500 is held as well and is not in the total.

**Tax that ends in half a minor unit.** Sahra sells three items. Tax is rounded on each line, and a half goes up: AED 4.31, and AED 90.21 in total. Tax on the sum of AED 85.90 would be 4.30, and a half to the even neighbour would give 4.28.

| Item | Price | 5 % of it | Tax |
|---|---|---|---|
| Roll of tape | AED 45.30 | 2.265 | AED 2.27 |
| Pack of batteries | AED 18.10 | 0.905 | AED 0.91 |
| Lens cleaning set | AED 22.50 | 1.125 | AED 1.13 |

| Afterwards | What happened | Result |
|---|---|---|
| Two days late | Northlight: a camera at $600, agreed from Mon 11 Jan 09:00 to Thu 14 Jan 10:00 for $1,800.00. It came back on Fri 15 Jan at 15:00, so Thursday and Friday are late | A late fee of $600 × 2 = $1,200.00. With tax, $3,307.50 in total. Without the late fee, the five days would have cost as much as the three |
| Two days late, five units | Northlight: five panels at $80, with the same times | A late fee of $80 × 2 × 5 = $800.00 before tax |
| Late on a day that is paid already † | Northlight: agreed from Mon 11 Jan 09:00 to Thu 14 Jan 14:00, which is 4 days. Back on Fri 15 Jan at 15:00, which makes 5 | 1 late day |
| Late, but before the cut-off time † | Northlight: agreed from Mon 11 Jan 09:00 to Thu 14 Jan 09:00, which is 3 days. Back on that Thursday at 09:30, which is still 3 | No late day |
| Late within the period that is paid † | Sahra: agreed on Thu 14 Jan from 10:00 to 14:00, which is 1 period. Back at 16:00, which is still 1 | No late day |
| Late into the next period † | Sahra: agreed from Thu 14 Jan 10:00 to Fri 15 Jan 10:00, which is 1 period. Back on that Friday at 11:00, which makes 2 | 1 late day |
| Extended in time † | The camera of the first row. On Wednesday, staff extend the rental to Fri 15 Jan 15:00 | No late fee. 5 chargeable days, factor 3, so still $1,800.00 before tax |
| Cancelled in time | The camera for a week, for $1,800.00 before tax, 24 hours before pickup | No fee |
| Cancelled on the evening before | The same, later than that | $600.00 before tax |
| Cancelled on the evening before, five units | Five panels at $80 for a week, so $1,200.00 before tax | $80 × 5 = $400.00 before tax |

**No row yet.** These come with the code of their rule: the limit on the cancellation fee, the replacement value after many late days, a deposit as a percentage, terms of a customer, the largest order value for the waiver, and a late return after a late pickup.

### † Open until the owner confirms

The code will do what is written here, provisionally.

About the demo houses, so data and not rules:

- Which house counts days in which way, and the times 10:00 and 15:00.
- The factors of both houses, that Northlight has a weekend rule with a factor of 1, and that Sahra has none.
- The waiver of 15 %, the discount ceiling of 20 % and the deposit of $2,500.
- Which lines are taxed at which rate, but for the waiver at Northlight (D15). An accountant must check this before a real house uses it. That holds above all for the waiver in California, and for the place where tax is rounded in the Emirates.

About days and factors:

- **A clock time on the next day that the clock skips** ends the period after the gap: 02:45 becomes 03:45. **Of one that it shows twice,** the first one ends the period. Both are as in DEC-58. The cut-off time is read in the same way, and a return is compared with that moment. `isPastMinute`, which opening hours use, compares what the clock shows. It would count 2 days instead of 3 for a return at the second 01:20 with a cut-off at 01:30.
- **A date that is there twice,** because the clock goes back over midnight: the count begins with the date that the clock shows at the pickup, and a later date counts as soon as its cut-off time, or the time of the pickup at a house that counts periods of 24 hours, has passed for the first time. So a rental is never free, and a later return never costs less, also when the gear is back on the date before the pickup. A pickup that is later, but on the date before, can cost a day more. St John's in Canada did this until 2011. No time zone does it from 2026 to 2036, as the zones are known today.
- **A date that the calendar skips** is billed like any other. Apia went from 29 to 31 December 2011. A rental from the 29th at 09:00 to the 31st at 11:00, with a cut-off at 10:00, has 3 chargeable days, although 26 hours pass.
- **Zones whose distance from UTC has seconds in it,** a known limit of history: a period of 24 hours can end up to a minute too early or too late there. Monrovia was the last one, until 1972.
- **The weekend rule** goes with calendar days only. It ends at the cut-off time on Monday and has no time of its own. The time on Friday from which it applies is a moment, like the cut-off time. In Amman, the clock went back from 01:00 to 00:00 on Friday 25 October 2019. With a weekend from 00:30, a pickup at the second 00:15 is in the weekend, because the first 00:30 has passed.
- **The days of the weekend** are Saturday and Sunday for every house. The alternative is a setting, for houses whose weekend is Friday and Saturday.
- **A factor and a weekend factor** have at most two decimals. The factors for 1 to 6 days must not fall.
- **Factor tables:** each line uses the table of its model or category, and the tenant's standard table when neither has one. A kit with a rate of its own uses the tenant's standard table, and a kit priced as the sum of its components prices each one by itself.

About amounts:

- **Plain prices:** sales, services and fees are not multiplied by the billing factor, and each fee is a line of its own.
- **A kit priced as the sum of its components** is one line. The prices of its components are rounded one by one, and each has the lower of the table and the weekend. A discount and tax are taken from the line.
- **A kit with a rate of its own** uses the standard table. So the same day rate can cost less in a kit: a crane at $400 a day with a table of 4 costs $1,600.00 for a week by itself, and $1,200.00 as a kit at $400 a day.
- **The order discount** is shared in proportion, and units left over go as rule 8 says. When lines change places, a unit can move only between two lines with the same amount left. So no total changes, and neither does the tax, as long as those lines have the same rate of tax. With different rates it can: of two lines of $15.00, one taxed at 10.25 % and one not, with 12.5 % off the order, the tax is $1.34 or $1.35.
- **An amount off a line** is for all its units together, as the price of the line is.
- **A discount that is too high:** all of the price can be given away, but not more. A larger amount is refused and not cut, because it is a mistake. So when staff remove a line and rentals for $40.00 are left under $50.00 off the order, the order has no price until they change the discount.
- **An order without rental lines** refuses an amount off the order, and a percentage takes nothing. The screen should say so.
- **A day rate that staff lower by hand** is not a discount, and the ceiling does not see it: $400 in place of $500 needs no permission.
- **Percentages** have at most two decimals.
- **Quantities** are whole numbers from 1 on. For 2.5 hours of an assistant at $80.00, staff enter one unit at $200.00.
- **Prices** are not below zero, so a credit for goodwill cannot be a line. The credit note (section 2) needs a rule of its own.
- **The base of the ceiling** is the rental lines. **A known gap:** a discount on a sale, a service or a fee needs no permission, however high it is, until the owner decides.
- **The ceiling and rounding:** whether the discounts are judged before or after rounding. The answer until the owner decides is that they need the permission only when they are above the ceiling both times. A percentage above the ceiling needs none when what it takes is rounded to an amount within it: 21 % of $0.01 is $0.00. Judged only after rounding, 20 % of $33.33 would need it. Judged only before, an order that shows exactly 20 % could need it.
- **Customer terms** do not count toward the discount ceiling, because they were agreed before.
- **Prices are shown without tax,** and a location may have tax rates of its own.
- **Rounding:** the price of a line, or of each component of a kit that is priced as their sum, is rounded for all its units together and not for each unit. A discount is rounded first and then subtracted.
- **Units on two lines in place of one** can cost a little more or less. The limit is one minor unit for a model or a kit with a rate of its own, and one for each component of a kit that is priced as their sum. With a percentage off each line, it is one more. Two kits of two parts at $0.01, with a factor of 1.5, cost $0.06 on one line and $0.08 on two. An amount off the line that is divided over the two lines changes nothing about the limit. But whichever costs less, the one line or the two, can refuse an amount that the other accepts.
- **The deposit** is not part of the price. That of an order with a waiver can be the deductible of the waiver, as that of an order with a COI can be the deductible of the COI.
- **The largest order value for which the waiver is allowed** (section 6) is a setting of the tenant.

About what happens afterwards:

- **Late days** are the chargeable days up to the real return minus those of the agreed period. Both are counted from the agreed pickup, so that a late pickup does not hide a late return.
- **Late fees:** the day rate is the one before discounts, there is no waiver on it and no cap, and the replacement value takes the place of the late fees and is not added to them.
- **An extension in time** is priced again as one longer rental.
- **An early pickup:** whether it costs anything is open.
- **An early return** gives no money back. Staff can give a discount.
- **The cancellation fee** has one limit before pickup and no tiers. Its 24 hours are time that passes. It is never more than the price of the rental. Whether it is taxed is open.

Open questions, for the pieces that come later:

- What calculates a stored document again, and what then happens to its stored shares, when an order changes.
- Whether an accessory that is mandatory or added by default has a price of its own.
- Whether a kit keeps its own rate when one of its components is swapped.
- The tax of fees other than late fees. A line says that it is a fee, but not which one.
- The tax of a kit whose components have different rates of tax.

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
