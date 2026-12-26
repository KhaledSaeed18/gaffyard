import type { Locale } from '@gaffyard/contracts/locale';
import { type Location, type LocationInput, locationIdSchema } from '@gaffyard/contracts/location';
import type { DayHours, OpeningHours } from '@gaffyard/contracts/opening-hours';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { utcTimestampSchema } from '@gaffyard/contracts/timestamp';
import { seedIdBody } from './new-id.ts';
import type { Seed } from './store.ts';

/**
 * The records a tenant starts with. The same tenant always gets the same ones, with the same ids and
 * times, so tests and links can rely on them.
 */
export function createSeed({
  id: tenantId,
  defaultLocale,
}: Pick<Tenant, 'id' | 'defaultLocale'>): Seed {
  return {
    locations: places[defaultLocale].map(([name, street, city, region, postalCode], index) => {
      const createdAt = new Date(firstDay + index * createdEveryMs);
      const isChanged = index % 3 === 0;
      const updatedAt = isChanged ? new Date(createdAt.getTime() + changedAfterMs) : createdAt;
      const location: Location = {
        id: locationIdSchema.parse(`loc_${seedIdBody(tenantId, createdAt, index)}`),
        tenantId,
        version: isChanged ? 2 : 1,
        name,
        address: { street, city, region, postalCode },
        openingHours: weeks[index % weeks.length] ?? workdays,
        prepBays: (index * 5) % 9,
        createdAt: utcTimestampSchema.parse(createdAt.toISOString()),
        updatedAt: utcTimestampSchema.parse(updatedAt.toISOString()),
      };
      return location;
    }),
  };
}

const hourMs = 3_600_000;
const firstDay = Date.UTC(2026, 0, 5, 16);
const createdEveryMs = 53 * hourMs;
const changedAfterMs = 700 * hourMs;

const day: DayHours = { opens: '08:00', closes: '18:00' };
const longDay: DayHours = { opens: '06:30', closes: '21:00' };
const halfDay: DayHours = { opens: '09:00', closes: '13:00' };

const workdays: OpeningHours = {
  monday: day,
  tuesday: day,
  wednesday: day,
  thursday: day,
  friday: day,
  saturday: null,
  sunday: null,
};
const weeks: readonly OpeningHours[] = [
  { ...workdays, saturday: halfDay },
  workdays,
  {
    monday: longDay,
    tuesday: longDay,
    wednesday: longDay,
    thursday: longDay,
    friday: longDay,
    saturday: longDay,
    sunday: longDay,
  },
  { ...workdays, friday: halfDay },
];

type Address = LocationInput['address'];
type Place = readonly [
  name: LocationInput['name'],
  street: Address['street'],
  city: Address['city'],
  region: Address['region'],
  postalCode: Address['postalCode'],
];

/** In the language the tenant works in, because a name is data and is not translated. Not real addresses. */
const places: Readonly<Record<Locale, readonly Place[]>> = {
  en: [
    ['Burbank Main', '2140 Olive Avenue', 'Burbank', 'CA', '91502'],
    ['Hollywood', '6420 Cahuenga Court', 'Los Angeles', 'CA', '90038'],
    ['Culver City', '9310 Jefferson Place', 'Culver City', 'CA', '90232'],
    ['Downtown Arts District', '815 Mateo Row', 'Los Angeles', 'CA', '90021'],
    ['North Hollywood', '11200 Magnolia Way', 'Los Angeles', 'CA', '91601'],
    ['Glendale', '530 San Fernando Lane', 'Glendale', 'CA', '91204'],
    ['Santa Monica', '1725 Colorado Court', 'Santa Monica', 'CA', '90404'],
    ['Pasadena', '88 Raymond Place', 'Pasadena', 'CA', '91105'],
    ['Long Beach Studios', '400 Pine Harbor Drive', 'Long Beach', 'CA', '90802'],
    ['Van Nuys Grip House', '7650 Sepulveda Row', 'Los Angeles', 'CA', '91405'],
    ['Santa Clarita Ranch', '25100 Rye Canyon Loop', 'Santa Clarita', 'CA', '91355'],
    ['El Segundo', '310 Main Yard', 'El Segundo', 'CA', '90245'],
    ['Inglewood', '1050 Manchester Lane', 'Inglewood', 'CA', '90301'],
    ['Sun Valley Trucks', '8801 Tujunga Yard', 'Los Angeles', 'CA', '91352'],
    ['Chatsworth', '20940 Lassen Court', 'Los Angeles', 'CA', '91311'],
    ['Torrance', '2300 Crenshaw Place', 'Torrance', 'CA', '90501'],
    ['Malibu Pop-up', '22700 Coast Loop', 'Malibu', 'CA', '90265'],
    ['Anaheim', '1200 Katella Court', 'Anaheim', 'CA', '92805'],
    ['Irvine', '16 Technology Lane', 'Irvine', 'CA', '92618'],
    ['San Diego Bay', '3650 Kettner Row', 'San Diego', 'CA', '92101'],
    ['Palm Springs Desert Unit', '480 Indian Canyon Way', 'Palm Springs', 'CA', '92262'],
    ['Ventura', '940 Thompson Lane', 'Ventura', 'CA', '93001'],
    ['Santa Barbara', '27 Gutierrez Place', 'Santa Barbara', 'CA', '93101'],
    ['Sacramento', '1801 R Street Yard', 'Sacramento', 'CA', '95811'],
    ['Oakland', '560 Third Yard', 'Oakland', 'CA', '94607'],
    ['San Francisco', '1290 Indiana Row', 'San Francisco', 'CA', '94107'],
    ['San Jose', '75 Montgomery Court', 'San Jose', 'CA', '95110'],
  ],
  ar: [
    ['القوز الرئيسي', 'شارع المستودعات 12', 'دبي', 'دبي', ''],
    ['مدينة الاستوديوهات', 'طريق الاستوديوهات 3', 'دبي', 'دبي', ''],
    ['مدينة الإنتاج', 'شارع الإنتاج 8', 'دبي', 'دبي', ''],
    ['الخليج التجاري', 'شارع المراسي 40', 'دبي', 'دبي', ''],
    ['ديرة', 'شارع المرقبات 17', 'دبي', 'دبي', ''],
    ['جبل علي', 'طريق الميناء 22', 'دبي', 'دبي', ''],
    ['ند الشبا', 'شارع الخيل 5', 'دبي', 'دبي', ''],
    ['دبي الجنوب', 'طريق المعارض 9', 'دبي', 'دبي', ''],
    ['حتا الجبلية', 'طريق السد 1', 'حتا', 'دبي', ''],
    ['ياس', 'شارع ياس 11', 'أبوظبي', 'أبوظبي', ''],
    ['المصفح', 'شارع الورش 31', 'أبوظبي', 'أبوظبي', ''],
    ['خليفة', 'شارع الريم 6', 'أبوظبي', 'أبوظبي', ''],
    ['العين', 'شارع الواحة 14', 'العين', 'أبوظبي', ''],
    ['ليوا الصحراوي', 'طريق الكثبان 2', 'ليوا', 'أبوظبي', ''],
    ['الظفرة', 'شارع النخيل 7', 'مدينة زايد', 'أبوظبي', ''],
    ['الشارقة الصناعية', 'شارع الصناعة 18', 'الشارقة', 'الشارقة', ''],
    ['مدينة الشارقة للإعلام', 'طريق الإعلام 4', 'الشارقة', 'الشارقة', ''],
    ['خورفكان', 'كورنيش الميناء 3', 'خورفكان', 'الشارقة', ''],
    ['كلباء', 'شارع القرم 6', 'كلباء', 'الشارقة', ''],
    ['عجمان', 'شارع الاتحاد 25', 'عجمان', 'عجمان', ''],
    ['أم القيوين', 'شارع الخور 10', 'أم القيوين', 'أم القيوين', ''],
    ['رأس الخيمة', 'شارع المنتصر 13', 'رأس الخيمة', 'رأس الخيمة', ''],
    ['جبل جيس', 'طريق القمة 1', 'رأس الخيمة', 'رأس الخيمة', ''],
    ['الفجيرة', 'شارع حمد 20', 'الفجيرة', 'الفجيرة', ''],
    ['دبا', 'شارع الشاطئ 8', 'دبا', 'الفجيرة', ''],
    ['مسافي', 'طريق الوادي 2', 'مسافي', 'الفجيرة', ''],
  ],
};
