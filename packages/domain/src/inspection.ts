import { refuseInvalidWindow, type StockWindow, stockWindowKind } from './availability.ts';
import { type Buffers, blockedWindow, type RentalPeriod } from './rental-period.ts';
import { instantOf, localTimeAt } from './zoned-time.ts';

const utcDayLength = 86_400_000;

/** A mandatory inspection that units have to pass. An advisory one takes nothing away (doc 02). */
export interface InspectionDue extends Pick<StockWindow, 'id' | 'quantity' | 'assetIds'> {
  /** The last day on which the units are good without it, as `YYYY-MM-DD`. */
  readonly dueOn: string;
}

/** The first instant after a day in a time zone. What is due on that day is overdue from then on. */
export function overdueFrom(dueOn: string, timeZone: string): number {
  // The day after is one of the calendar, where every day has the same length.
  const midnight = instantOf({ day: dueOn, minuteOfDay: 0 }, 'UTC');
  return instantOf({ ...localTimeAt(midnight + utcDayLength, 'UTC'), minuteOfDay: 0 }, timeZone);
}

interface InspectionQuestion {
  readonly inspections: readonly InspectionDue[];
  readonly now: number;
  /** That of the tenant. */
  readonly timeZone: string;
  readonly rental: RentalPeriod;
  readonly buffers: Buffers;
}

interface Inspections {
  /** What takes units away: only the inspections that are overdue now, and from now on. */
  readonly overdue: StockWindow[];
  /** For a warning: the units count, and become overdue in the rental or its buffers, or before. */
  readonly dueLater: InspectionDue[];
}

/**
 * What the inspections of a model mean for a new booking. A date in the future takes nothing away.
 * Otherwise nobody could book a unit beyond its next inspection.
 */
export function inspectionsFor({
  inspections,
  now,
  timeZone,
  rental,
  buffers,
}: InspectionQuestion): Inspections {
  // Refuses a moment or a zone that does not exist, also when there is no inspection.
  localTimeAt(now, timeZone);
  const { end } = blockedWindow(rental, buffers);
  const overdue: StockWindow[] = [];
  const dueLater: InspectionDue[] = [];
  for (const inspection of inspections) {
    const { id, quantity, assetIds, dueOn } = inspection;
    const window = {
      id,
      kind: stockWindowKind.inspectionOverdue,
      quantity,
      assetIds,
      start: now,
      end: Number.POSITIVE_INFINITY,
    };
    refuseInvalidWindow(window);
    const from = overdueFrom(dueOn, timeZone);
    if (from <= now) {
      overdue.push(window);
    } else if (from < end) {
      dueLater.push(inspection);
    }
  }
  return { overdue, dueLater };
}
