/**
 * The 25 most populous US metropolitan areas (Census Vintage 2025 estimates), plus
 * four extra hubs: San Jose, Raleigh, Portland (26th) and Nashville (34th).
 *
 * `rpp` is the Bureau of Economic Analysis "Regional Price Parity, all items" for the
 * metro area, data year 2025 (table MARPP, released Dec 10, 2026, which also revised 2021 to 2024).
 * 100 = the US average price level. 112.6 means prices about 12.6% above average.
 *
 * Tax is modelled for someone who both lives and works in the principal city named.
 */

export type StateId =
  | 'ny' | 'ca' | 'il' | 'tx' | 'ga' | 'dc' | 'fl' | 'pa' | 'az' | 'ma'
  | 'mi' | 'wa' | 'mn' | 'co' | 'nc' | 'md' | 'mo' | 'or' | 'tn';

export type LocalId = 'nyc' | 'philadelphia' | 'detroit' | 'denver' | 'baltimore' | 'stlouis' | 'portland';

export interface Metro {
  id: string;
  /** Short name shown in the app. */
  name: string;
  /** Official metropolitan statistical area title. */
  msa: string;
  cbsa: string;
  /** Census population rank, or null for the extra hubs outside the top 25. */
  rank: number | null;
  state: StateId;
  stateName: string;
  local: LocalId | null;
  /** BEA all-items Regional Price Parity, 2025. US = 100. */
  rpp: number;
  /** BEA housing (rents) Regional Price Parity, 2025. Shown for context only. */
  rppHousing: number;
}

export const RPP_DATA_YEAR = 2025;
/** The day BEA published the RPP_DATA_YEAR table (news release BEA 26-54). */
export const RPP_RELEASED = 'December 10, 2026';

export const METROS: readonly Metro[] = [
  { id: 'new-york', name: 'New York, NY', msa: 'New York-Newark-Jersey City, NY-NJ', cbsa: '35620', rank: 1, state: 'ny', stateName: 'New York', local: 'nyc', rpp: 113.75, rppHousing: 148.777 },
  { id: 'los-angeles', name: 'Los Angeles, CA', msa: 'Los Angeles-Long Beach-Anaheim, CA', cbsa: '31080', rank: 2, state: 'ca', stateName: 'California', local: null, rpp: 111.431, rppHousing: 170.486 },
  { id: 'chicago', name: 'Chicago, IL', msa: 'Chicago-Naperville-Elgin, IL-IN', cbsa: '16980', rank: 3, state: 'il', stateName: 'Illinois', local: null, rpp: 103.644, rppHousing: 112.096 },
  { id: 'dallas', name: 'Dallas, TX', msa: 'Dallas-Fort Worth-Arlington, TX', cbsa: '19100', rank: 4, state: 'tx', stateName: 'Texas', local: null, rpp: 102.69, rppHousing: 117.928 },
  { id: 'houston', name: 'Houston, TX', msa: 'Houston-Pasadena-The Woodlands, TX', cbsa: '26420', rank: 5, state: 'tx', stateName: 'Texas', local: null, rpp: 98.942, rppHousing: 104.498 },
  { id: 'atlanta', name: 'Atlanta, GA', msa: 'Atlanta-Sandy Springs-Roswell, GA', cbsa: '12060', rank: 6, state: 'ga', stateName: 'Georgia', local: null, rpp: 99.877, rppHousing: 110.998 },
  { id: 'washington', name: 'Washington, DC', msa: 'Washington-Arlington-Alexandria, DC-VA-MD-WV', cbsa: '47900', rank: 7, state: 'dc', stateName: 'District of Columbia', local: null, rpp: 107.68, rppHousing: 150.852 },
  { id: 'miami', name: 'Miami, FL', msa: 'Miami-Fort Lauderdale-West Palm Beach, FL', cbsa: '33100', rank: 8, state: 'fl', stateName: 'Florida', local: null, rpp: 112.317, rppHousing: 155.627 },
  { id: 'philadelphia', name: 'Philadelphia, PA', msa: 'Philadelphia-Camden-Wilmington, PA-NJ-DE-MD', cbsa: '37980', rank: 9, state: 'pa', stateName: 'Pennsylvania', local: 'philadelphia', rpp: 102.124, rppHousing: 113.317 },
  { id: 'phoenix', name: 'Phoenix, AZ', msa: 'Phoenix-Mesa-Chandler, AZ', cbsa: '38060', rank: 10, state: 'az', stateName: 'Arizona', local: null, rpp: 103.476, rppHousing: 121.16 },
  { id: 'boston', name: 'Boston, MA', msa: 'Boston-Cambridge-Newton, MA-NH', cbsa: '14460', rank: 11, state: 'ma', stateName: 'Massachusetts', local: null, rpp: 109.884, rppHousing: 148.235 },
  { id: 'riverside', name: 'Riverside, CA', msa: 'Riverside-San Bernardino-Ontario, CA', cbsa: '40140', rank: 12, state: 'ca', stateName: 'California', local: null, rpp: 107.802, rppHousing: 129.396 },
  { id: 'san-francisco', name: 'San Francisco, CA', msa: 'San Francisco-Oakland-Fremont, CA', cbsa: '41860', rank: 13, state: 'ca', stateName: 'California', local: null, rpp: 116.511, rppHousing: 194.81 },
  { id: 'detroit', name: 'Detroit, MI', msa: 'Detroit-Warren-Dearborn, MI', cbsa: '19820', rank: 14, state: 'mi', stateName: 'Michigan', local: 'detroit', rpp: 98.645, rppHousing: 94.651 },
  { id: 'seattle', name: 'Seattle, WA', msa: 'Seattle-Tacoma-Bellevue, WA', cbsa: '42660', rank: 15, state: 'wa', stateName: 'Washington', local: null, rpp: 111.934, rppHousing: 151.088 },
  { id: 'minneapolis', name: 'Minneapolis, MN', msa: 'Minneapolis-St. Paul-Bloomington, MN-WI', cbsa: '33460', rank: 16, state: 'mn', stateName: 'Minnesota', local: null, rpp: 105.332, rppHousing: 112.158 },
  { id: 'tampa', name: 'Tampa, FL', msa: 'Tampa-St. Petersburg-Clearwater, FL', cbsa: '45300', rank: 17, state: 'fl', stateName: 'Florida', local: null, rpp: 103.428, rppHousing: 125.745 },
  { id: 'san-diego', name: 'San Diego, CA', msa: 'San Diego-Chula Vista-Carlsbad, CA', cbsa: '41740', rank: 18, state: 'ca', stateName: 'California', local: null, rpp: 113.288, rppHousing: 179.303 },
  { id: 'denver', name: 'Denver, CO', msa: 'Denver-Aurora-Centennial, CO', cbsa: '19740', rank: 19, state: 'co', stateName: 'Colorado', local: 'denver', rpp: 105.158, rppHousing: 147.295 },
  { id: 'orlando', name: 'Orlando, FL', msa: 'Orlando-Kissimmee-Sanford, FL', cbsa: '36740', rank: 20, state: 'fl', stateName: 'Florida', local: null, rpp: 99.232, rppHousing: 123.364 },
  { id: 'charlotte', name: 'Charlotte, NC', msa: 'Charlotte-Concord-Gastonia, NC-SC', cbsa: '16740', rank: 21, state: 'nc', stateName: 'North Carolina', local: null, rpp: 95.165, rppHousing: 97.397 },
  { id: 'baltimore', name: 'Baltimore, MD', msa: 'Baltimore-Columbia-Towson, MD', cbsa: '12580', rank: 22, state: 'md', stateName: 'Maryland', local: 'baltimore', rpp: 103.692, rppHousing: 118.008 },
  { id: 'st-louis', name: 'St. Louis, MO', msa: 'St. Louis, MO-IL', cbsa: '41180', rank: 23, state: 'mo', stateName: 'Missouri', local: 'stlouis', rpp: 93.623, rppHousing: 78.888 },
  { id: 'san-antonio', name: 'San Antonio, TX', msa: 'San Antonio-New Braunfels, TX', cbsa: '41700', rank: 24, state: 'tx', stateName: 'Texas', local: null, rpp: 94.018, rppHousing: 94.661 },
  { id: 'austin', name: 'Austin, TX', msa: 'Austin-Round Rock-San Marcos, TX', cbsa: '12420', rank: 25, state: 'tx', stateName: 'Texas', local: null, rpp: 97.344, rppHousing: 120.402 },
  { id: 'san-jose', name: 'San Jose, CA', msa: 'San Jose-Sunnyvale-Santa Clara, CA', cbsa: '41940', rank: null, state: 'ca', stateName: 'California', local: null, rpp: 113.133, rppHousing: 211.406 },
  { id: 'portland', name: 'Portland, OR', msa: 'Portland-Vancouver-Hillsboro, OR-WA', cbsa: '38900', rank: null, state: 'or', stateName: 'Oregon', local: 'portland', rpp: 107.484, rppHousing: 125.06 },
  { id: 'nashville', name: 'Nashville, TN', msa: 'Nashville-Davidson--Murfreesboro--Franklin, TN', cbsa: '34980', rank: null, state: 'tn', stateName: 'Tennessee', local: null, rpp: 97.737, rppHousing: 104.405 },
  { id: 'raleigh', name: 'Raleigh, NC', msa: 'Raleigh-Cary, NC', cbsa: '39580', rank: null, state: 'nc', stateName: 'North Carolina', local: null, rpp: 95.91, rppHousing: 103.376 },
];

export const DEFAULT_METRO_ID = 'new-york';

const BY_ID = new Map(METROS.map((m) => [m.id, m]));

/** Look up a metro; unknown ids fall back to the first metro so the app never crashes. */
export function getMetro(id: string): Metro {
  return BY_ID.get(id) ?? (METROS[0] as Metro);
}

export function isKnownMetro(id: string): boolean {
  return BY_ID.has(id);
}

/** Metros sorted by name, for the city picker. */
export const METROS_BY_NAME: readonly Metro[] = [...METROS].sort((a, b) => a.name.localeCompare(b.name));
