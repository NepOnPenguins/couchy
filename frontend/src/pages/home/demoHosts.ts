import type { HostingStatus } from '../../api/types';
import type { MapPin } from './hostStats';

/*
 * About 300 made-up hosts around the world, shown only on the start page map so it does not
 * look empty while Couchy has few members. They exist nowhere else: not in the database, not
 * in search. Turn them off with VITE_DEMO_HOSTS=false.
 *
 * The list is generated with a fixed seed, so it is the same on every visit. Photos are
 * placeholder portraits from randomuser.me.
 */

interface NamePool {
  women: string[];
  men: string[];
  lastNames: string[];
}

const pool = (women: string, men: string, lastNames: string): NamePool => ({
  women: women.split(' '),
  men: men.split(' '),
  // Some last names have spaces ("de Jong"), so they are separated by commas.
  lastNames: lastNames.split(','),
});

const NAMES: Record<string, NamePool> = {
  tr: pool('Elif Zeynep Ayşe Defne Ece Selin Nehir Melis Ebru', 'Mert Emre Can Burak Kerem Onur Barış Kaan Arda Cem', 'Yılmaz,Kaya,Demir,Şahin,Çelik,Arslan,Koç,Aydın,Öztürk'),
  de: pool('Lena Anna Marie Sophie Laura Hannah Julia Clara', 'Lukas Jonas Felix Paul Max Leon Tobias Jan', 'Müller,Schmidt,Weber,Wagner,Becker,Hoffmann,Schulz,Koch'),
  fr: pool('Camille Léa Chloé Manon Inès Julie Margaux Élise', 'Lucas Hugo Louis Théo Antoine Julien Nicolas Mathis', 'Martin,Bernard,Dubois,Laurent,Moreau,Lefebvre,Girard,Roux'),
  es: pool('Lucía Carmen Sofía Marta Paula Elena Alba Nuria', 'Pablo Javier Diego Alejandro Sergio Álvaro Daniel Marc', 'García,Martínez,López,Sánchez,Romero,Navarro,Torres,Ruiz'),
  it: pool('Giulia Chiara Francesca Sara Martina Alessia', 'Marco Luca Matteo Andrea Lorenzo Davide Simone', 'Rossi,Russo,Ferrari,Esposito,Bianchi,Romano,Colombo,Ricci'),
  pt: pool('Inês Beatriz Mariana Joana Rita Catarina', 'João Tiago Diogo Pedro Rui Miguel', 'Silva,Santos,Ferreira,Pereira,Costa,Oliveira,Sousa'),
  uk: pool('Emma Olivia Amelia Sophie Grace Charlotte Aoife Niamh', 'Oliver Harry Jack George Tom James Liam Conor', 'Smith,Jones,Taylor,Brown,Wilson,Evans,Murphy,Walsh'),
  nl: pool('Sanne Fleur Anouk Lotte Eva', 'Daan Bram Sem Thijs Ruben', 'de Jong,Jansen,de Vries,Bakker,Visser,Smit'),
  nordic: pool('Astrid Freja Ingrid Sofie Aino Elsa', 'Erik Lars Oskar Mikkel Eetu Nils', 'Johansson,Nielsen,Hansen,Andersson,Virtanen,Larsen'),
  ce: pool('Zuzana Kasia Anna Eszter Petra Agnieszka', 'Tomáš Jakub Bence Piotr Marek Ádám', 'Novák,Kowalski,Nagy,Svoboda,Nowak,Horváth,Kovács'),
  gr: pool('Eleni Maria Sofia Katerina Despina', 'Nikos Giorgos Kostas Dimitris Yannis', 'Papadopoulos,Georgiou,Nikolaou,Pappas'),
  na: pool('Maya Emily Olivia Ava Chloe Hannah Zoe Madison Isabelle', 'Noah Ethan Jacob Tyler Ryan Marcus Owen Caleb', 'Johnson,Williams,Miller,Davis,Anderson,Thompson,Tremblay,Nguyen'),
  latam: pool('Valentina Camila Isabella Daniela Mariana Ximena Lucía Catalina', 'Diego Santiago Mateo Sebastián Andrés Joaquín Tomás Felipe', 'Hernández,González,Rodríguez,Pérez,Gómez,Díaz,Flores,Vargas'),
  br: pool('Ana Beatriz Larissa Gabriela Juliana Fernanda', 'Lucas Gabriel Rafael Thiago Bruno Felipe', 'Souza,Lima,Almeida,Carvalho,Ribeiro,Barbosa'),
  ar: pool('Amina Layla Nour Yasmin Salma Hana', 'Omar Youssef Karim Tariq Ali Hamza', 'El Idrissi,Haddad,Mansour,Saleh,Khalil'),
  af: pool('Thandi Amara Wanjiru Ama Chiamaka Aisha Zola', 'Kofi Sipho Tunde Kwame Jabari Musa Thabo', 'Nkosi,Mensah,Okafor,Otieno,Mwangi,Adeyemi'),
  jp: pool('Yuki Haruka Aoi Sakura Mei Rin', 'Haruto Ren Sota Takumi Kenji Daiki', 'Tanaka,Sato,Suzuki,Takahashi,Watanabe,Ito'),
  kr: pool('Jisoo Minji Seoyeon Hana Yuna', 'Minjun Jihoon Hyun Taeyang Dohyun', 'Kim,Lee,Park,Choi,Jung,Kang'),
  in: pool('Priya Ananya Aisha Kavya Meera Riya', 'Arjun Rohan Vikram Aditya Rahul Karan', 'Sharma,Patel,Iyer,Singh,Gupta,Reddy'),
  sea: pool('Anong Linh Siti Maria Mei Nadia Putri', 'Somchai Minh Arief Jose Wei Rizal Kiet', 'Srisuk,Nguyen,Tan,Santos,Lim,Wijaya'),
  cn: pool('Mei Lin Xinyi Wen Ting', 'Wei Jun Hao Chen Yu', 'Chen,Lin,Wang,Zhang,Liu'),
  oc: pool('Chloe Ruby Isla Mia Ella Aroha', 'Jack Lachlan Cooper Liam Tane Riley', 'Wilson,Smith,Brown,Walker,Kelly,Ngata'),
};

// City, country, latitude, longitude, name pool, number of hosts.
type City = [string, string, number, number, keyof typeof NAMES, number];

const CITIES: City[] = [
  ['İstanbul', 'Türkiye', 41.015, 28.979, 'tr', 12],
  ['Ankara', 'Türkiye', 39.925, 32.85, 'tr', 5],
  ['İzmir', 'Türkiye', 38.42, 27.14, 'tr', 6],
  ['Antalya', 'Türkiye', 36.89, 30.7, 'tr', 4],
  ['Bursa', 'Türkiye', 40.19, 29.06, 'tr', 2],
  ['Eskişehir', 'Türkiye', 39.77, 30.52, 'tr', 3],
  ['Trabzon', 'Türkiye', 41.0, 39.72, 'tr', 2],
  ['Gaziantep', 'Türkiye', 37.07, 37.38, 'tr', 2],
  ['Nevşehir', 'Türkiye', 38.64, 34.83, 'tr', 3],
  ['Fethiye', 'Türkiye', 36.62, 29.12, 'tr', 3],
  ['Mardin', 'Türkiye', 37.31, 40.74, 'tr', 1],
  ['Çanakkale', 'Türkiye', 40.15, 26.41, 'tr', 2],

  ['Berlin', 'Germany', 52.52, 13.405, 'de', 6],
  ['Munich', 'Germany', 48.137, 11.575, 'de', 3],
  ['Hamburg', 'Germany', 53.55, 10.0, 'de', 3],
  ['Cologne', 'Germany', 50.94, 6.96, 'de', 2],
  ['Vienna', 'Austria', 48.208, 16.373, 'de', 3],
  ['Zurich', 'Switzerland', 47.377, 8.54, 'de', 2],
  ['Paris', 'France', 48.857, 2.352, 'fr', 6],
  ['Lyon', 'France', 45.764, 4.835, 'fr', 2],
  ['Marseille', 'France', 43.3, 5.39, 'fr', 2],
  ['Brussels', 'Belgium', 50.85, 4.35, 'fr', 2],
  ['Madrid', 'Spain', 40.417, -3.704, 'es', 4],
  ['Barcelona', 'Spain', 41.39, 2.165, 'es', 5],
  ['Seville', 'Spain', 37.389, -5.984, 'es', 2],
  ['Valencia', 'Spain', 39.47, -0.376, 'es', 2],
  ['Rome', 'Italy', 41.9, 12.496, 'it', 4],
  ['Milan', 'Italy', 45.464, 9.19, 'it', 3],
  ['Florence', 'Italy', 43.77, 11.255, 'it', 2],
  ['Naples', 'Italy', 40.85, 14.268, 'it', 2],
  ['Lisbon', 'Portugal', 38.722, -9.139, 'pt', 4],
  ['Porto', 'Portugal', 41.15, -8.61, 'pt', 2],
  ['London', 'United Kingdom', 51.507, -0.128, 'uk', 6],
  ['Manchester', 'United Kingdom', 53.48, -2.24, 'uk', 2],
  ['Edinburgh', 'United Kingdom', 55.953, -3.19, 'uk', 2],
  ['Dublin', 'Ireland', 53.35, -6.26, 'uk', 2],
  ['Amsterdam', 'Netherlands', 52.37, 4.895, 'nl', 4],
  ['Rotterdam', 'Netherlands', 51.92, 4.48, 'nl', 2],
  ['Stockholm', 'Sweden', 59.33, 18.07, 'nordic', 3],
  ['Copenhagen', 'Denmark', 55.676, 12.568, 'nordic', 3],
  ['Oslo', 'Norway', 59.91, 10.75, 'nordic', 2],
  ['Helsinki', 'Finland', 60.17, 24.94, 'nordic', 2],
  ['Warsaw', 'Poland', 52.23, 21.01, 'ce', 3],
  ['Kraków', 'Poland', 50.06, 19.94, 'ce', 3],
  ['Prague', 'Czechia', 50.075, 14.437, 'ce', 3],
  ['Budapest', 'Hungary', 47.497, 19.04, 'ce', 3],
  ['Athens', 'Greece', 37.98, 23.73, 'gr', 3],
  ['Thessaloniki', 'Greece', 40.64, 22.94, 'gr', 2],

  ['New York', 'United States', 40.73, -73.99, 'na', 6],
  ['San Francisco', 'United States', 37.77, -122.42, 'na', 3],
  ['Los Angeles', 'United States', 34.05, -118.24, 'na', 3],
  ['Chicago', 'United States', 41.88, -87.63, 'na', 3],
  ['Austin', 'United States', 30.27, -97.74, 'na', 2],
  ['New Orleans', 'United States', 29.95, -90.07, 'na', 2],
  ['Seattle', 'United States', 47.61, -122.33, 'na', 2],
  ['Toronto', 'Canada', 43.65, -79.38, 'na', 3],
  ['Montreal', 'Canada', 45.5, -73.57, 'na', 3],
  ['Vancouver', 'Canada', 49.26, -123.12, 'na', 3],
  ['Mexico City', 'Mexico', 19.43, -99.13, 'latam', 4],
  ['Oaxaca', 'Mexico', 17.06, -96.72, 'latam', 2],
  ['Bogotá', 'Colombia', 4.71, -74.07, 'latam', 2],
  ['Medellín', 'Colombia', 6.24, -75.58, 'latam', 2],
  ['Lima', 'Peru', -12.05, -77.03, 'latam', 2],
  ['Cusco', 'Peru', -13.53, -71.97, 'latam', 2],
  ['Santiago', 'Chile', -33.45, -70.67, 'latam', 3],
  ['Buenos Aires', 'Argentina', -34.6, -58.4, 'latam', 4],
  ['Montevideo', 'Uruguay', -34.87, -56.17, 'latam', 2],
  ['São Paulo', 'Brazil', -23.55, -46.63, 'br', 3],
  ['Rio de Janeiro', 'Brazil', -22.91, -43.22, 'br', 3],
  ['Salvador', 'Brazil', -12.97, -38.47, 'br', 2],
  ['Florianópolis', 'Brazil', -27.59, -48.54, 'br', 2],

  ['Marrakech', 'Morocco', 31.63, -7.99, 'ar', 3],
  ['Cairo', 'Egypt', 30.04, 31.24, 'ar', 3],
  ['Amman', 'Jordan', 31.95, 35.93, 'ar', 2],
  ['Dubai', 'United Arab Emirates', 25.2, 55.29, 'ar', 2],
  ['Cape Town', 'South Africa', -33.93, 18.46, 'af', 3],
  ['Johannesburg', 'South Africa', -26.2, 28.05, 'af', 2],
  ['Nairobi', 'Kenya', -1.29, 36.82, 'af', 3],
  ['Kigali', 'Rwanda', -1.95, 30.06, 'af', 2],
  ['Accra', 'Ghana', 5.6, -0.19, 'af', 2],
  ['Lagos', 'Nigeria', 6.52, 3.38, 'af', 2],

  ['Tokyo', 'Japan', 35.68, 139.69, 'jp', 5],
  ['Kyoto', 'Japan', 35.01, 135.77, 'jp', 2],
  ['Osaka', 'Japan', 34.69, 135.5, 'jp', 2],
  ['Seoul', 'South Korea', 37.57, 126.98, 'kr', 3],
  ['Busan', 'South Korea', 35.18, 129.08, 'kr', 2],
  ['Mumbai', 'India', 19.08, 72.88, 'in', 3],
  ['Delhi', 'India', 28.61, 77.21, 'in', 3],
  ['Bangalore', 'India', 12.97, 77.59, 'in', 3],
  ['Panaji', 'India', 15.49, 73.83, 'in', 2],
  ['Bangkok', 'Thailand', 13.75, 100.52, 'sea', 3],
  ['Chiang Mai', 'Thailand', 18.79, 98.98, 'sea', 2],
  ['Hanoi', 'Vietnam', 21.03, 105.85, 'sea', 2],
  ['Ho Chi Minh City', 'Vietnam', 10.78, 106.7, 'sea', 2],
  ['Ubud', 'Indonesia', -8.51, 115.26, 'sea', 2],
  ['Singapore', 'Singapore', 1.35, 103.82, 'sea', 2],
  ['Kuala Lumpur', 'Malaysia', 3.14, 101.69, 'sea', 2],
  ['Manila', 'Philippines', 14.6, 121.01, 'sea', 2],
  ['Taipei', 'Taiwan', 25.03, 121.56, 'cn', 3],
  ['Hong Kong', 'Hong Kong', 22.32, 114.17, 'cn', 2],
  ['Shanghai', 'China', 31.23, 121.47, 'cn', 2],
  ['Sydney', 'Australia', -33.88, 151.18, 'oc', 3],
  ['Melbourne', 'Australia', -37.81, 144.96, 'oc', 3],
  ['Brisbane', 'Australia', -27.47, 153.03, 'oc', 2],
  ['Auckland', 'New Zealand', -36.85, 174.76, 'oc', 3],
  ['Wellington', 'New Zealand', -41.29, 174.78, 'oc', 2],
];

/** Small seeded random number generator (mulberry32), so the list never changes. */
function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(): MapPin[] {
  const random = seededRandom(2026);
  const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
  const pins: MapPin[] = [];
  let women = 0;
  let men = 0;

  for (const [city, country, latitude, longitude, region, count] of CITIES) {
    const names = NAMES[region];
    for (let i = 0; i < count; i++) {
      const isWoman = random() < 0.5;
      const roll = random();
      const hostingStatus: HostingStatus = roll < 0.55 ? 'CAN_HOST' : roll < 0.85 ? 'MAY_HOST' : 'CANT_HOST';
      pins.push({
        id: `demo-${pins.length + 1}`,
        name: `${pick(isWoman ? names.women : names.men)} ${pick(names.lastNames).charAt(0)}.`,
        city,
        district: null,
        country,
        hostingStatus,
        // randomuser.me has portraits 0-99 in each folder.
        photoUrl: isWoman
          ? `https://randomuser.me/api/portraits/women/${women++ % 100}.jpg`
          : `https://randomuser.me/api/portraits/men/${men++ % 100}.jpg`,
        // Somewhere within a few kilometres of the city centre.
        latitude: latitude + (random() - 0.5) * 0.06,
        longitude: longitude + (random() - 0.5) * 0.06,
      });
    }
  }
  return pins;
}

export const DEMO_HOSTS: readonly MapPin[] = generate();

/** On unless VITE_DEMO_HOSTS is "false". Read at call time so tests can switch it. */
export function demoHostsEnabled(): boolean {
  return import.meta.env.VITE_DEMO_HOSTS !== 'false';
}
