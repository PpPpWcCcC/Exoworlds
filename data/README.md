# Data snapshot

`exoplanets.csv` is a static export from NASA Exoplanet Archive's public TAP service.

Query used:

```sql
select pl_name, hostname, disc_year, disc_pubdate, discoverymethod, disc_facility,
       disc_locale, sy_pnum, pl_orbper, pl_orbsmax, pl_rade, pl_bmasse, pl_eqt,
       st_teff, st_rad, st_mass, sy_dist
from pscomppars
order by disc_year asc, pl_name asc
```

The visualization derives two extra client-side categories from this file:

- `method_group` — Transit, Radial Velocity, Microlensing, Imaging, Timing, Other
- `radius_class` — Earth-size, Super-Earth, Neptune-like, Gas giant, Unknown
