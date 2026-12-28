# Rusutsu ski run map

Static page, no build step. Live at https://benkw26.github.io/rusutsu/

- `runs.js`: run facts copied from the resort's trail map page. Edit here if gradings change.
- `app.js`: draws run and lift lines from OpenStreetMap (Overpass API, fetched by the visitor's browser and cached for 7 days) on GSI Japan map tiles.
- `vendor/`: Leaflet 1.9.4 and the Overpass typeface, with their licences.

Run and lift lines are © OpenStreetMap contributors, ODbL.
