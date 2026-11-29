# Punto de Venta — Pizzería

A web point-of-sale (POS) app for a pizzeria: sell products, register cash-only
sales with change calculation, handle returns, and close the register (corte
de caja) at the end of a shift. Data is shared across devices through
Supabase, so a tablet at the counter and a phone in the kitchen see the same
open register.

## Stack

- Vite + React 19 + TypeScript (strict)
- Tailwind CSS 4 (`@tailwindcss/vite`)
- Supabase (Postgres + Auth) via `@supabase/supabase-js` v2
- React Router, Zod 4 for validation
- Vitest + Testing Library (domain logic is test-driven)
- `vite-plugin-pwa` (manifest only, so the app can be added to an iPhone/iPad home screen)

## Architecture

Screaming architecture by feature, with a container/presentational split
inside each feature's `ui/` folder:

```
src/
  features/
    auth/           login, session/profile context, RequireAuth, RequireRole
    products/       admin CRUD for categories/products
    sales/          cart, change calculation, POS screen, checkout modal
    returns/        return quantity validation, returns screen
    cash-register/  open register, corte de caja, cash session context
    printing/       80mm kitchen tickets, their layout and the print transport
  shared/
    money.ts        cents-based arithmetic + MXN formatting
    supabase/       Supabase client, hand-written DB types, RPC helper
    ui/             Button, Input, Modal, MoneyText, Spinner, ErrorBanner
supabase/
  migrations/       hand-written SQL (schema, RLS, RPCs, trigger)
  seed.sql          sample categories/products
```

Each feature's `domain/` folder holds pure, unit-tested functions (money,
cart, change, returnable quantity, cash summary). `infrastructure/` wraps
Supabase calls. `ui/` has one container component per screen plus
presentational children.

**Money** is always an integer number of cents (`price_cents`,
`total_cents`, etc.) to avoid floating-point rounding errors. Currency is
MXN, timezone is `America/Mexico_City`, and there is a single shared
register (only one cash session can be open at a time).

## Security model

Sales, returns, and cash sessions are **never written directly** by the
client. They go through `SECURITY DEFINER` Postgres functions
(`create_sale`, `create_return`, `open_cash_session`, `close_cash_session`,
`get_cash_summary`) that:

- re-read prices from `products` on the server — a tampered client-side
  price is never trusted;
- validate business rules server-side (payment covers the total, return
  quantity does not exceed sold minus already-returned, only one open
  register);
- run with `search_path` pinned to `public` and check `auth.uid()` inside
  the function body.

Row Level Security is enabled on every table. `sales`, `sale_items`,
`returns`, `return_items`, and `cash_sessions` have **no** insert/update/
delete policies (writes only happen through the RPCs above), and
`INSERT`/`UPDATE`/`DELETE` grants on those tables are explicitly revoked
from `anon`/`authenticated` as defense in depth. See
`supabase/migrations/20260912120000_init.sql` for the full policy set.

## Prerequisites

- Node.js 24+ and npm
- A Supabase project ([supabase.com](https://supabase.com)) — the Supabase
  CLI/Docker are **not** required; the SQL in `supabase/` is applied by hand.

## Setup

```bash
npm install
cp env.sample .env
```

> This repo ships the env template as `env.sample` instead of `.env.example`
> because the sandbox this project was authored in blocks writing any
> `.env*` file. Rename/copy it to `.env.example` and/or `.env` locally —
> either name works the same way with Vite as long as your local `.env`
> exists with real values.

Fill in `.env` with your Supabase project's values (Project Settings → API):

```
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
```

`VITE_SUPABASE_URL` must be the project's base URL (no `/rest/v1/` suffix) —
the Supabase client library appends the API path itself.

If these are missing, the app fails gracefully with a clear Spanish message
instead of crashing.

## Database setup

1. Create a Supabase project.
2. Apply the migration. Either:
   - **SQL editor**: open the Supabase dashboard → SQL Editor, paste the
     contents of `supabase/migrations/20260912120000_init.sql`, and run it.
     Then paste and run `supabase/seed.sql` for sample categories/products.
   - **Supabase CLI** (recommended once the project is linked): see
     *Applying migrations with the Supabase CLI* below.
3. Create your first user by signing up through the app's login screen (or
   Authentication → Users → Add user in the dashboard). A `profiles` row is
   created automatically for every new `auth.users` row, defaulting to the
   `cashier` role.
4. Promote a user to `admin` with a plain SQL update (never hardcode
   credentials in a migration or seed file):

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'owner@example.com');
   ```

5. If a user was created in Supabase Auth **before** the migration ran (or
   otherwise ended up without a matching `profiles` row), login fails with
   "Tu usuario no tiene un perfil registrado…". Backfill the missing rows
   with:

   ```sql
   insert into public.profiles (id, full_name, role)
   select id, '', 'cashier' from auth.users
   on conflict (id) do nothing;
   ```

## Applying migrations with the Supabase CLI

Install the CLI **globally**, never through `npx`: `npx` downloads each version
into its own cache directory, so every upgrade is a brand-new binary for macOS
and the Keychain asks for your password again on every `db push`.

```bash
brew install supabase/tap/supabase   # fixed path: /opt/homebrew/bin/supabase
supabase --version                   # 3.x from the tap
supabase login                       # opens the browser once for your account
supabase link --project-ref <ref>    # asks the DB password once; stores it in the Keychain
```

Then, from the repo root:

```bash
supabase db push --remote --dry-run   # lists only the pending migrations
supabase db push --remote --yes       # applies them
supabase db query --remote --read-only "<sql>"   # read-only checks against production
```

Durable credentials live in the macOS **Keychain** (service `Supabase CLI`), not
in this repo and not in `.env`. Behaviour to expect:

- The first `db push` on a new machine may show a Keychain dialog; choose
  **Always Allow**. A `brew upgrade supabase` can show it once again, because the
  Cellar path changes with the version.
- Keep `/opt/homebrew/bin` ahead of any npm global prefix in your `PATH`, or a
  `sudo npm i -g supabase` would shadow the brew binary and bring the prompts
  back.
- `db push` connects to Postgres as the `postgres` role: the `anon` key in
  `.env` can never run DDL, which is why a privileged credential is required.

## Scripts

```bash
npm run dev       # start the dev server
npm run test      # run Vitest once (pass -- --run explicitly in CI)
npm run lint      # oxlint
npm run build     # type-check (tsc -b) + production build
npm run preview   # preview the production build locally
```

## Impresión de tiques en cocina

La cocina puede imprimir un tique de 80 mm por cada pedido que llega a su estación. Las
dos opciones viven en la base de datos (`kitchen_ticket_printing`) y se administran desde
la pantalla **Cocina** (solo un admin puede cambiarlas):

- **Imprimir tique en cocina al llegar el pedido** — el dispositivo de cocina imprime el
tique de cada pedido que llega mientras su pantalla está abierta. Los pedidos que ya
estaban en la cola al abrir la pantalla no se imprimen, así que refrescar nunca reimprime
toda la cola; para repetir uno se usa **Imprimir tique** en su tarjeta.
- **Abrir cocina al mandar un pedido** — al enviar un pedido desde `/pedidos`, la caja
salta a la pantalla de Cocina.

El tique sale con el diálogo de impresión del navegador, en un documento propio de 80 mm
(`@page { size: 80mm auto }`): funciona con cualquier impresora térmica que tenga su
driver instalado en el equipo, sin instalar nada más, y muestra turno, mesa o cliente,
hora, servicio, ficha, hora de recogida, mesero, cada línea con porciones, estilos,
ingredientes y extras, notas y la estación que lo imprimió.

El transporte está aislado en `src/features/printing/infrastructure/printTransport.ts`:
para pasar a una impresora de red ESC/POS (por ejemplo con un puente local tipo QZ Tray)
se implementa otra `PrintTransport` y se devuelve desde `activePrintTransport()`; ni las
pantallas ni las opciones cambian. Con el diálogo del navegador el sistema operativo
muestra su ventana de impresión; para impresión silenciosa hace falta ese puente local.

Con **Imprimir tique en cocina al llegar el pedido** prendido, los pedidos nuevos **ya no toman
ficha**: el reparto de fichas físicas (1..50) se pausa y el tique impreso pasa a identificar el
pedido por mesa y nombre del cliente. La pausa vive en la base (`free_order_token()` devuelve
`null` en ese modo, y por ahí pasan el alta, la liberación de programados y la re-adquisición al
agregar productos). Los pedidos que ya estaban abiertos conservan su ficha hasta cerrarse, y al
apagar la opción las fichas vuelven a repartirse. Migración asociada:
`supabase/migrations/20261205120000_no_token_when_printing.sql`.

Requiere la migración `supabase/migrations/20261204120000_kitchen_ticket_printing.sql`
(tabla más los RPCs `get_kitchen_ticket_printing`, `admin_set_kitchen_ticket_printing` y
`device_kitchen_ticket_printing`). Sin ella, la pantalla de Cocina muestra el error de
carga de las opciones y la impresión automática queda apagada.

## Deploying to Vercel

Deployment itself was intentionally left out of this build (no Vercel
project or Supabase cloud project was created here), but the repo is ready:

1. Import the repo into Vercel (framework preset: Vite).
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment
   variables in the Vercel project settings.
3. `vercel.json` already rewrites every route to `/index.html`, which this
   client-side-routed SPA needs (otherwise refreshing `/devoluciones` or any
   non-root route would 404).
4. After deploying, open the URL on iPhone, iPad, and a Windows browser to
   confirm the responsive POS/cart layout and the "Add to Home Screen" PWA
   install prompt.

## Manual end-to-end test plan

1. Log in as admin → create a category and a few products.
2. Log in as cashier on a second browser/device → confirm the cashier
   cannot reach `/admin/productos` or `/admin/historial`.
3. Open the register with a fondo of $500 → sell two items paying $1,000 →
   confirm the change shown is correct and the confirm button is disabled
   until enough cash is entered.
4. From the other device, confirm the sale is visible in Devoluciones →
   return one item → confirm the refund amount is correct and that
   returning more than was sold is rejected.
5. Corte de caja: confirm expected = fondo + ventas − devoluciones → enter
   counted cash → confirm the difference and that the session appears in
   the admin history after closing.
6. Try calling `create_sale` with a tampered price via the Supabase client
   directly (e.g. from the browser console) → confirm the server still
   charges the real DB price.
7. From an admin account, turn on **Imprimir tique en cocina al llegar el pedido**
   and open a kitchen device: send an order from `/pedidos` on another screen →
   confirm exactly one ticket prints for the new order (the queue already on
   screen must not print again), and that **Imprimir tique** on a card prints it
   again. Turn on **Abrir cocina al mandar un pedido** → confirm the till opens
   Cocina right after sending.

## Notes / known limitations

- Payment is cash-only, by design (no card/terminal integration).
- Only one cash register session may be open at a time (enforced by a
  partial unique index in Postgres), matching the single shared register.
- `src/shared/supabase/database.types.ts` was written by hand to match the
  migration, since `supabase gen types` requires the CLI/a linked project.
  Regenerate it once you have that available.
