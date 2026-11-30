# Demo data served with the site

`countries.json` is the world map that most demos on the documentation site draw on. It is not part of the published package.

- Source: Natural Earth, 1:110m Cultural Vectors, Admin 0 – Countries (`ne_110m_admin_0_countries.geojson` of [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector), version 5.2.0-pre, downloaded 2026-11-30).
- Licence: public domain. "All versions of Natural Earth raster + vector map data found on this website are in the public domain" ([terms of use](https://www.naturalearthdata.com/about/terms-of-use/)). No permission or credit is needed; the map credits "Natural Earth" in its attribution all the same.
- Changes: each country keeps two properties, `name` (`NAME`) and `color` (`MAPCOLOR7`, 1 to 7, so that no two neighbours share a colour); coordinates are rounded to two decimals (about 1 km), with points that became duplicates removed. 177 features, 173 kB, 53 kB gzipped.

The other data the demos read comes from the hosts listed on the site's component index, under "Demo data".
