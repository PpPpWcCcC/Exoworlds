import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const query = [
  'select pl_name,hostname,disc_year,disc_pubdate,discoverymethod,disc_facility,disc_locale,sy_pnum,',
  'pl_orbper,pl_orbsmax,pl_rade,pl_bmasse,pl_eqt,st_teff,st_rad,st_mass,sy_dist',
  'from pscomppars order by disc_year asc, pl_name asc'
].join('');

const url = `https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=${encodeURIComponent(query)}&format=csv`;
const response = await fetch(url);
if (!response.ok) {
  throw new Error(`Failed to fetch data: ${response.status} ${response.statusText}`);
}
const csv = await response.text();
const outPath = path.join(__dirname, '..', 'data', 'exoplanets.csv');
await writeFile(outPath, csv, 'utf8');
console.log(`Wrote ${outPath}`);
