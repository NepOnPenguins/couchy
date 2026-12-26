import type { HostingStatus } from '../../api/types';
import { findBigCity } from '../../data/bigCities';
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

// City (from bigCities.ts), name pool, number of hosts.
type CityHosts = [string, keyof typeof NAMES, number];

const CITIES: CityHosts[] = [
  ['İstanbul', 'tr', 12],
  ['Ankara', 'tr', 5],
  ['İzmir', 'tr', 6],
  ['Antalya', 'tr', 4],
  ['Bursa', 'tr', 2],
  ['Eskişehir', 'tr', 3],
  ['Trabzon', 'tr', 2],
  ['Gaziantep', 'tr', 2],
  ['Nevşehir', 'tr', 3],
  ['Fethiye', 'tr', 3],
  ['Mardin', 'tr', 1],
  ['Çanakkale', 'tr', 2],
  ['Berlin', 'de', 6],
  ['Munich', 'de', 3],
  ['Hamburg', 'de', 3],
  ['Cologne', 'de', 2],
  ['Vienna', 'de', 3],
  ['Zurich', 'de', 2],
  ['Paris', 'fr', 6],
  ['Lyon', 'fr', 2],
  ['Marseille', 'fr', 2],
  ['Brussels', 'fr', 2],
  ['Madrid', 'es', 4],
  ['Barcelona', 'es', 5],
  ['Seville', 'es', 2],
  ['Valencia', 'es', 2],
  ['Rome', 'it', 4],
  ['Milan', 'it', 3],
  ['Florence', 'it', 2],
  ['Naples', 'it', 2],
  ['Lisbon', 'pt', 4],
  ['Porto', 'pt', 2],
  ['London', 'uk', 6],
  ['Manchester', 'uk', 2],
  ['Edinburgh', 'uk', 2],
  ['Dublin', 'uk', 2],
  ['Amsterdam', 'nl', 4],
  ['Rotterdam', 'nl', 2],
  ['Stockholm', 'nordic', 3],
  ['Copenhagen', 'nordic', 3],
  ['Oslo', 'nordic', 2],
  ['Helsinki', 'nordic', 2],
  ['Warsaw', 'ce', 3],
  ['Kraków', 'ce', 3],
  ['Prague', 'ce', 3],
  ['Budapest', 'ce', 3],
  ['Athens', 'gr', 3],
  ['Thessaloniki', 'gr', 2],
  ['New York', 'na', 6],
  ['San Francisco', 'na', 3],
  ['Los Angeles', 'na', 3],
  ['Chicago', 'na', 3],
  ['Austin', 'na', 2],
  ['New Orleans', 'na', 2],
  ['Seattle', 'na', 2],
  ['Toronto', 'na', 3],
  ['Montreal', 'na', 3],
  ['Vancouver', 'na', 3],
  ['Mexico City', 'latam', 4],
  ['Oaxaca', 'latam', 2],
  ['Bogotá', 'latam', 2],
  ['Medellín', 'latam', 2],
  ['Lima', 'latam', 2],
  ['Cusco', 'latam', 2],
  ['Santiago', 'latam', 3],
  ['Buenos Aires', 'latam', 4],
  ['Montevideo', 'latam', 2],
  ['São Paulo', 'br', 3],
  ['Rio de Janeiro', 'br', 3],
  ['Salvador', 'br', 2],
  ['Florianópolis', 'br', 2],
  ['Marrakech', 'ar', 3],
  ['Cairo', 'ar', 3],
  ['Amman', 'ar', 2],
  ['Dubai', 'ar', 2],
  ['Cape Town', 'af', 3],
  ['Johannesburg', 'af', 2],
  ['Nairobi', 'af', 3],
  ['Kigali', 'af', 2],
  ['Accra', 'af', 2],
  ['Lagos', 'af', 2],
  ['Tokyo', 'jp', 5],
  ['Kyoto', 'jp', 2],
  ['Osaka', 'jp', 2],
  ['Seoul', 'kr', 3],
  ['Busan', 'kr', 2],
  ['Mumbai', 'in', 3],
  ['Delhi', 'in', 3],
  ['Bangalore', 'in', 3],
  ['Panaji', 'in', 2],
  ['Bangkok', 'sea', 3],
  ['Chiang Mai', 'sea', 2],
  ['Hanoi', 'sea', 2],
  ['Ho Chi Minh City', 'sea', 2],
  ['Ubud', 'sea', 2],
  ['Singapore', 'sea', 2],
  ['Kuala Lumpur', 'sea', 2],
  ['Manila', 'sea', 2],
  ['Taipei', 'cn', 3],
  ['Hong Kong', 'cn', 2],
  ['Shanghai', 'cn', 2],
  ['Sydney', 'oc', 3],
  ['Melbourne', 'oc', 3],
  ['Brisbane', 'oc', 2],
  ['Auckland', 'oc', 3],
  ['Wellington', 'oc', 2],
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

  for (const [city, region, count] of CITIES) {
    const { country, latitude, longitude } = findBigCity(city)!;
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
