# Aqua Origin

Traceability and supply-chain platform for aquaculture (shrimp and fish), starting in Andhra Pradesh.
It records every step from farmer → farm → pond → culture cycle → harvest → procurement → plant lot →
processing batch → package, and gives each package a QR code that opens a public origin page.

> Aqua Origin is an independent platform. It is **not** a government application and is **not**
> integrated with MPEDA or any certification body. "Verified" means checked by an Aqua Origin
> verification officer.

## Repository layout

| Path | What it is |
|---|---|
| `supabase/migrations/` | Postgres schema, business rules (triggers), Row Level Security, dashboards, storage buckets |
| `supabase/seed.sql` | Demo data (organisations, users, farmers, ponds, cultures, harvests, procurement, batches, packages) |
| `supabase/functions/notify/` | Edge function that emails users when their account is approved/rejected (Resend) |
| `apps/web/` | Next.js 16 web app: admin, verification, procurement, plant, exporter, reports, public QR page |
| `apps/mobile/` | Expo (React Native) app: field officers, verifiers, farmers, QR scanning |

## Demo mode (no backend needed)

If no Supabase keys are set, both apps start in **demo mode**: they serve the seed data read-only, exactly
as each role would see it through the database rules, and show sign-in buttons for every sample user.
Saving is disabled ("Demo mode: changes are not saved"). To refresh the sample data after changing
`seed.sql`, re-export `apps/web/src/demo/demo-data.json` (and copy it to `apps/mobile/src/demo/`).
Demo mode switches off by itself as soon as the keys below are set; the `src/demo` folders can then be deleted.

```powershell
npm --prefix apps/web run dev        # web: http://localhost:3000
```
```powershell
npm --prefix apps/mobile run web     # mobile app in a browser: http://localhost:8081
```

## Running locally with Supabase

Prerequisites: Node 20+, Docker (for the local Supabase stack).

```powershell
cd aqua-origin
npx supabase start          # starts Postgres, Auth, Storage, Studio
npx supabase db reset       # applies all migrations + seed.sql
npx supabase status         # shows API URL, anon key and service_role key
```

### Web

```powershell
cd apps/web
copy .env.example .env.local   # fill NEXT_PUBLIC_SUPABASE_URL / ANON_KEY / SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev                    # http://localhost:3000
```

### Mobile

```powershell
cd apps/mobile
copy .env.example .env         # use your computer's LAN IP so a phone can reach Supabase
npm install
npx expo start                 # scan with Expo Go, or press a / i for an emulator
```

### Email (optional)

```powershell
npx supabase secrets set RESEND_API_KEY=... NOTIFY_FROM="Aqua Origin <no-reply@yourdomain>"
npx supabase functions deploy notify
```

## Demo accounts (seed data only)

All demo users share the password `AquaOrigin#2026`. Change or delete them before any real use.

| Email | Role |
|---|---|
| superadmin@aquaorigin.test | Super Admin |
| admin@aquaorigin.test | Admin |
| officer@aquaorigin.test | Field Officer |
| verifier@aquaorigin.test | Verification Officer |
| farmer@aquaorigin.test | Farmer |
| buyer@aquaorigin.test | Buyer / Exporter |
| procurement@aquaorigin.test | Procurement Staff |
| plant@aquaorigin.test | Plant Manager |
| newofficer@aquaorigin.test | Field Officer awaiting approval |

Demo QR page: `http://localhost:3000/traceability/DEMO-TRACE-VANNAMEI-0001`

## Roles and access

| Capability | Super Admin | Admin | Field Officer | Verifier | Farmer | Buyer | Procurement | Plant |
|---|---|---|---|---|---|---|---|---|
| Approve accounts / manage users | ✓ | ✓ (not admins) | | | | | | |
| MPEDA numbers & identity documents | ✓ | only if granted | | | | | | |
| Register farmers, farms, ponds, cultures | ✓ | ✓ | assigned farmers | | | | | |
| Verify records | ✓ | ✓ | | ✓ (not own records) | | | | |
| See own farm, crops, sales, payments | | | | | ✓ | | | |
| Procure verified harvests | ✓ | ✓ | | | | own org | own org | |
| Lots, batches, packaging, QR labels | ✓ | ✓ | | | | | | own plant |
| Audit log, permissions, settings | ✓ | if granted | | | | | | |

Rules enforced in the database, not only in the UI:

- Only Farmer and Field Officer accounts can self-register, and they always start as *pending*.
  Privileged roles can only be created by an admin.
- Each table has Row Level Security. MPEDA and ID data are stored in a separate `farmer_sensitive` table
  and a private `sensitive` storage bucket, visible only with the `view_sensitive` permission
  (Super Admin by default; the Super Admin can grant it per admin).
- Records start *pending*. An approved record is locked; changing it needs an admin to reopen it,
  which creates a new verification revision. Verifiers cannot approve records they created.
- A pond cannot have two active cultures unless an authorised user records an overlap exception.
- Procurement cannot exceed the remaining verified harvest quantity, and `total = quantity × price`
  is computed by the database. Batches and lots cannot be over-allocated either.
- Lineage tables and the audit log are append-only.
- The public QR page calls one sanitized function (`get_public_trace`). It never returns phone numbers,
  addresses, GPS coordinates, prices, MPEDA numbers or internal IDs, and it marks each part of the origin
  as verified, not verified or not available. Settings → Public trace controls optional fields.

## Testing done

- All five migrations and the seed were applied to Postgres (PGlite) with a harness that also checked RLS
  per role, self-registration limits, verification locking, the culture overlap rule, overselling,
  immutability of lineage and audit tables, and anonymous access to the public trace.
- Web: `npm run lint`, `tsc` and `npm run build` pass.
- Mobile: `tsc`, `expo lint` and an Android bundle export pass.

Not yet done: running against a real Supabase stack (Docker was not available while building), and running
the mobile app on a device.

## Known limitations / next steps

- PDF output uses the browser's print-to-PDF (QR labels, trace reports). Spreadsheet export is CSV (opens in Excel).
- Maps use OpenStreetMap embeds; no polygon drawing of pond boundaries yet.
- The mobile app is online-only; offline capture and sync is a natural next step for rural areas.
- The original specification was cut off part-way through the dashboard section (at "Buyer dashboard"),
  so later sections were not available while building. The buyer dashboard shows procurement volume and
  value, pending payments, lots, batches, packages, QR scans and monthly trends; the "Available harvests"
  page lists verified stock that can be bought.
