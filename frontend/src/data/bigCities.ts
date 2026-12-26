import { placeKey } from '../utils/placeKey';
import { areaAround, type Area } from '../utils/area';

/*
 * Well-known cities, built into the app so that typing "ist" suggests İstanbul at once, even when
 * the place search service (Photon) is slow or down. Every other place comes from Photon.
 * The start page also puts its sample hosts in these cities.
 */

export interface BigCity {
  name: string;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  /** The city and its districts. */
  area: Area;
  /** placeKeys of the name and of its names in other languages. */
  keys: string[];
}

// About how far a big city reaches from its centre.
const CITY_RADIUS_KM = 25;

// Name, country, country code, latitude, longitude, other names.
type Row = [string, string, string, number, number, string?];

const ROWS: Row[] = [
  ['İstanbul', 'Türkiye', 'TR', 41.015, 28.979],
  ['Ankara', 'Türkiye', 'TR', 39.925, 32.85],
  ['İzmir', 'Türkiye', 'TR', 38.42, 27.14],
  ['Antalya', 'Türkiye', 'TR', 36.89, 30.7],
  ['Bursa', 'Türkiye', 'TR', 40.19, 29.06],
  ['Eskişehir', 'Türkiye', 'TR', 39.77, 30.52],
  ['Trabzon', 'Türkiye', 'TR', 41.0, 39.72],
  ['Gaziantep', 'Türkiye', 'TR', 37.07, 37.38],
  ['Nevşehir', 'Türkiye', 'TR', 38.64, 34.83, 'Cappadocia,Kapadokya'],
  ['Fethiye', 'Türkiye', 'TR', 36.62, 29.12],
  ['Mardin', 'Türkiye', 'TR', 37.31, 40.74],
  ['Çanakkale', 'Türkiye', 'TR', 40.15, 26.41],
  ['Adana', 'Türkiye', 'TR', 37.0, 35.32],
  ['Konya', 'Türkiye', 'TR', 37.87, 32.48],
  ['Kayseri', 'Türkiye', 'TR', 38.72, 35.49],
  ['Samsun', 'Türkiye', 'TR', 41.29, 36.33],
  ['Diyarbakır', 'Türkiye', 'TR', 37.91, 40.22],
  ['Mersin', 'Türkiye', 'TR', 36.8, 34.63],
  ['Denizli', 'Türkiye', 'TR', 37.78, 29.09],
  ['Bodrum', 'Türkiye', 'TR', 37.03, 27.43],

  ['Berlin', 'Germany', 'DE', 52.52, 13.405],
  ['Munich', 'Germany', 'DE', 48.137, 11.575, 'München,Münih'],
  ['Hamburg', 'Germany', 'DE', 53.55, 10.0],
  ['Cologne', 'Germany', 'DE', 50.94, 6.96, 'Köln'],
  ['Vienna', 'Austria', 'AT', 48.208, 16.373, 'Wien,Viyana'],
  ['Zurich', 'Switzerland', 'CH', 47.377, 8.54, 'Zürih'],
  ['Paris', 'France', 'FR', 48.857, 2.352],
  ['Lyon', 'France', 'FR', 45.764, 4.835],
  ['Marseille', 'France', 'FR', 43.3, 5.39, 'Marsilya'],
  ['Brussels', 'Belgium', 'BE', 50.85, 4.35, 'Bruxelles,Brüksel'],
  ['Madrid', 'Spain', 'ES', 40.417, -3.704],
  ['Barcelona', 'Spain', 'ES', 41.39, 2.165, 'Barselona'],
  ['Seville', 'Spain', 'ES', 37.389, -5.984, 'Sevilla'],
  ['Valencia', 'Spain', 'ES', 39.47, -0.376, 'Valensiya'],
  ['Rome', 'Italy', 'IT', 41.9, 12.496, 'Roma'],
  ['Milan', 'Italy', 'IT', 45.464, 9.19, 'Milano'],
  ['Florence', 'Italy', 'IT', 43.77, 11.255, 'Firenze,Floransa'],
  ['Naples', 'Italy', 'IT', 40.85, 14.268, 'Napoli'],
  ['Lisbon', 'Portugal', 'PT', 38.722, -9.139, 'Lisboa,Lizbon'],
  ['Porto', 'Portugal', 'PT', 41.15, -8.61],
  ['London', 'United Kingdom', 'GB', 51.507, -0.128, 'Londra,Londres'],
  ['Manchester', 'United Kingdom', 'GB', 53.48, -2.24],
  ['Edinburgh', 'United Kingdom', 'GB', 55.953, -3.19, 'Edinburg'],
  ['Dublin', 'Ireland', 'IE', 53.35, -6.26],
  ['Amsterdam', 'Netherlands', 'NL', 52.37, 4.895],
  ['Rotterdam', 'Netherlands', 'NL', 51.92, 4.48],
  ['Stockholm', 'Sweden', 'SE', 59.33, 18.07, 'Stokholm'],
  ['Copenhagen', 'Denmark', 'DK', 55.676, 12.568, 'København,Kopenhag'],
  ['Oslo', 'Norway', 'NO', 59.91, 10.75],
  ['Helsinki', 'Finland', 'FI', 60.17, 24.94],
  ['Warsaw', 'Poland', 'PL', 52.23, 21.01, 'Warszawa,Varşova'],
  ['Kraków', 'Poland', 'PL', 50.06, 19.94, 'Krakov,Cracow'],
  ['Prague', 'Czechia', 'CZ', 50.075, 14.437, 'Praha,Prag'],
  ['Budapest', 'Hungary', 'HU', 47.497, 19.04, 'Budapeşte'],
  ['Athens', 'Greece', 'GR', 37.98, 23.73, 'Athina,Atina'],
  ['Thessaloniki', 'Greece', 'GR', 40.64, 22.94, 'Selanik,Salonica'],
  ['New York', 'United States', 'US', 40.73, -73.99],
  ['San Francisco', 'United States', 'US', 37.77, -122.42],
  ['Los Angeles', 'United States', 'US', 34.05, -118.24],
  ['Chicago', 'United States', 'US', 41.88, -87.63],
  ['Austin', 'United States', 'US', 30.27, -97.74],
  ['New Orleans', 'United States', 'US', 29.95, -90.07],
  ['Seattle', 'United States', 'US', 47.61, -122.33],
  ['Toronto', 'Canada', 'CA', 43.65, -79.38],
  ['Montreal', 'Canada', 'CA', 45.5, -73.57],
  ['Vancouver', 'Canada', 'CA', 49.26, -123.12],
  ['Mexico City', 'Mexico', 'MX', 19.43, -99.13, 'Ciudad de México'],
  ['Oaxaca', 'Mexico', 'MX', 17.06, -96.72],
  ['Bogotá', 'Colombia', 'CO', 4.71, -74.07],
  ['Medellín', 'Colombia', 'CO', 6.24, -75.58],
  ['Lima', 'Peru', 'PE', -12.05, -77.03],
  ['Cusco', 'Peru', 'PE', -13.53, -71.97, 'Cuzco'],
  ['Santiago', 'Chile', 'CL', -33.45, -70.67],
  ['Buenos Aires', 'Argentina', 'AR', -34.6, -58.4],
  ['Montevideo', 'Uruguay', 'UY', -34.87, -56.17],
  ['São Paulo', 'Brazil', 'BR', -23.55, -46.63],
  ['Rio de Janeiro', 'Brazil', 'BR', -22.91, -43.22],
  ['Salvador', 'Brazil', 'BR', -12.97, -38.47],
  ['Florianópolis', 'Brazil', 'BR', -27.59, -48.54],
  ['Marrakech', 'Morocco', 'MA', 31.63, -7.99, 'Marakeş,Marrakesh'],
  ['Cairo', 'Egypt', 'EG', 30.04, 31.24, 'Kahire'],
  ['Amman', 'Jordan', 'JO', 31.95, 35.93],
  ['Dubai', 'United Arab Emirates', 'AE', 25.2, 55.29],
  ['Cape Town', 'South Africa', 'ZA', -33.93, 18.46, 'Kapstadt'],
  ['Johannesburg', 'South Africa', 'ZA', -26.2, 28.05],
  ['Nairobi', 'Kenya', 'KE', -1.29, 36.82],
  ['Kigali', 'Rwanda', 'RW', -1.95, 30.06],
  ['Accra', 'Ghana', 'GH', 5.6, -0.19],
  ['Lagos', 'Nigeria', 'NG', 6.52, 3.38],
  ['Tokyo', 'Japan', 'JP', 35.68, 139.69, 'Tokio'],
  ['Kyoto', 'Japan', 'JP', 35.01, 135.77],
  ['Osaka', 'Japan', 'JP', 34.69, 135.5],
  ['Seoul', 'South Korea', 'KR', 37.57, 126.98, 'Seul'],
  ['Busan', 'South Korea', 'KR', 35.18, 129.08],
  ['Mumbai', 'India', 'IN', 19.08, 72.88],
  ['Delhi', 'India', 'IN', 28.61, 77.21],
  ['Bangalore', 'India', 'IN', 12.97, 77.59, 'Bengaluru'],
  ['Panaji', 'India', 'IN', 15.49, 73.83],
  ['Bangkok', 'Thailand', 'TH', 13.75, 100.52],
  ['Chiang Mai', 'Thailand', 'TH', 18.79, 98.98],
  ['Hanoi', 'Vietnam', 'VN', 21.03, 105.85],
  ['Ho Chi Minh City', 'Vietnam', 'VN', 10.78, 106.7, 'Saigon'],
  ['Ubud', 'Indonesia', 'ID', -8.51, 115.26],
  ['Singapore', 'Singapore', 'SG', 1.35, 103.82, 'Singapur'],
  ['Kuala Lumpur', 'Malaysia', 'MY', 3.14, 101.69],
  ['Manila', 'Philippines', 'PH', 14.6, 121.01],
  ['Taipei', 'Taiwan', 'TW', 25.03, 121.56],
  ['Hong Kong', 'Hong Kong', 'HK', 22.32, 114.17],
  ['Shanghai', 'China', 'CN', 31.23, 121.47, 'Şanghay'],
  ['Sydney', 'Australia', 'AU', -33.88, 151.18],
  ['Melbourne', 'Australia', 'AU', -37.81, 144.96],
  ['Brisbane', 'Australia', 'AU', -27.47, 153.03],
  ['Auckland', 'New Zealand', 'NZ', -36.85, 174.76],
  ['Wellington', 'New Zealand', 'NZ', -41.29, 174.78],
];

export const BIG_CITIES: readonly BigCity[] = ROWS.map(([name, country, countryCode, latitude, longitude, others]) => ({
  name,
  country,
  countryCode,
  latitude,
  longitude,
  area: areaAround(latitude, longitude, CITY_RADIUS_KM),
  keys: [name, ...(others?.split(',') ?? [])].map(placeKey),
}));

/** The big city with this name, in any spelling: "istanbul", "Londra". */
export function findBigCity(name: string): BigCity | undefined {
  const key = placeKey(name);
  return BIG_CITIES.find((city) => city.keys.includes(key));
}

/** Big cities that start with what the user typed. */
export function matchBigCities(query: string, limit: number): BigCity[] {
  const key = placeKey(query);
  return key ? BIG_CITIES.filter((city) => city.keys.some((k) => k.startsWith(key))).slice(0, limit) : [];
}
