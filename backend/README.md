# Backend local development

The backend uses PostgreSQL. Set `DATABASE_URL` to a PostgreSQL connection string before starting the API. Admin access requires an `ADMIN_SESSION_SECRET` of at least 32 characters. `ADMIN_USERNAME` and `ADMIN_PASSWORD` are used only to create the initial Super Admin when the `admin_accounts` table is empty. Every Super Admin can create accounts and change their active status. Only the Super Admin whose username matches `ADMIN_MANAGER_USERNAME` can delete accounts; the default is `siagadmin`.

## Set up the database

1. Create or select a PostgreSQL database.
2. Run `schema.sql` in the database provider's SQL editor. It creates the application tables and indexes if they do not exist, and applies the report attachment and nullable-location changes to existing databases. It does not insert sample reports or contact details.
3. If `.env` does not exist yet, copy the example and replace its placeholder connection string:

   ```powershell
   Copy-Item .env.example .env
   ```

   Keep `.env` local. Do not commit the connection string to Git.
4. Start the API from the `backend` directory:

   ```powershell
   npm run dev
   ```

Generate a signing secret locally instead of reusing a database password:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Set the generated value and bootstrap credentials in the backend environment only. Run `schema.sql` before the first login so the `admin_accounts` table exists. On the first successful login, the environment credentials become the initial Super Admin only if no admin account exists. The `ADMIN_MANAGER_USERNAME` setting defaults to `siagadmin`; all active Super Admins can view accounts, create accounts, and change account status, while only the designated manager can delete accounts, including other Super Admin accounts. The manager account cannot disable or delete itself. There is no public admin registration. New account passwords are stored as salted scrypt hashes, and existing tokens are rejected as soon as their account is disabled or deleted. Admin tokens expire after eight hours. Do not put credentials in frontend variables or commit them.

When a user searches a city or shares their location, the API queries OpenStreetMap hospitals tagged `amenity=hospital` or `healthcare=hospital` through Overpass within 20 km of the selected point. It verifies the straight-line radius and sorts by distance. If Overpass errors or times out, the API falls back to a bounded Nominatim search; the response metadata identifies the source. Results are cached for 15 minutes and OpenStreetMap requests are queued at no more than one per second. OSM data can still be incomplete or inconsistently tagged; manually entered posko data remains separate. The UI links to OpenStreetMap and displays its required attribution.

Set `OVERPASS_URL` in the backend environment to switch to another compatible Overpass endpoint. `NOMINATIM_URL` configures place suggestions, while `NOMINATIM_REVERSE_URL` configures reverse geocoding.

The news section combines RSS articles from Antara News (including its Warta Bumi feed), Republika, CNN Indonesia, Tempo, and Mongabay Indonesia. Relevant stories are categorized into weather warnings, smoke and health, field response, and education/regulations, with up to three recent stories per category. A source that cannot be reached is logged and skipped while available feeds continue to be shown.

The fire report location picker uses OpenStreetMap tiles, `GET /api/hospitals/search?q=...` to suggest matching Indonesian places while the user types, and the admin-independent `GET /api/hospitals/reverse?lat=...&lng=...` endpoint to fill an editable address after a map point is selected. Choosing a search result fills the address and coordinates and moves the map marker. Place searches are debounced by the frontend, share the Nominatim one-request-per-second queue and 15-minute cache, and return at most five results. Set `NOMINATIM_URL` to use a compatible alternate search service and `NOMINATIM_REVERSE_URL` to configure reverse geocoding separately.

## Fire report photo attachments

The report form requires at least one JPG, PNG, or WebP photo, up to five files and 5 MB per file. The backend checks both the declared media type and file signature, and rejects reports without an attachment. Attachments are stored in PostgreSQL and can only be retrieved through the admin-authenticated API. Run `schema.sql` on an existing database before deploying this version; it creates the `report_attachments` table and removes the old default coordinates so reports without GPS are not assigned an unrelated location. Existing smoke-level values remain in old reports, but new reports no longer ask for a guessed smoke level.
