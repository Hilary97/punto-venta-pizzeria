# Feature: Kitchen ticket printing + open kitchen screen on send

Branch: `feat/kitchen-ticket-printing` (from `main` `e5c3cf2`)
Kitchen printers print an 80mm ticket on the kitchen device when an order arrives, and an option opens the kitchen screen when an order is sent.

## Specs

- S1: "que este la opcion de que apresca la interfaz de cocina al mandar pedidos" — a persisted option (default off) that, when on, takes the signed-in orders workspace to the kitchen screen (`/cocina`) after an order is sent successfully.
- S2: "que valla a imprimir tiktes" — a persisted option (default off) that, when on, makes the kitchen board print one ticket per order that arrives while the board is open.
- S3: User decision: "El dispositivo de cocina al recibir el pedido" — printing happens on the kitchen device when the order arrives, never on the device that sent it, so a single ticket is printed per order regardless of how many tills or waiter phones send orders.
- S4: The ticket is 80mm and shows: turn number, order label (table + customer name), created time, service badge, token (ficha), pickup time when scheduled, waiter name, and every pending line as `quantity × product` with pizza portions/styles/ingredients/extras and style descriptions, an "Agregado HH:MM" marker for lines added later, and the line note; then the order note and a footer with station and print time. The turn is the board's queue position (`#N`), printed separately from the ficha/token.
- S5: Every ticket card on the kitchen and delivery boards has a manual print action that prints that ticket regardless of S2.
- S6: "El dispositivo de cocina al recibir el pedido" — orders already in the queue when the board opens are not printed: only orders arriving afterwards print automatically, so a refresh never reprints the whole board. Reprinting is the manual action of S5.
- S7: User decision: "Todavía no compramos impresora" — printing goes through the browser print dialog with a self-contained 80mm document (no changes to the global print CSS of the corte de caja), behind a single print-transport module so a network/ESC-POS bridge can replace it later without touching the UI.
- S9: "ahora vamos a quitar las fichas porque los tickets impresos son los que servirán para identificar los productos" — while S2 is on, new orders take no token: the allocation of the physical fichas (1..50) pauses, no screen nor ticket mentions one, and the printed ticket identifies the order by table and customer name. Orders already open keep their ficha until they close, and switching S2 off resumes allocation.
- S8: The options are stored in the database like the kitchen toggle: readable by signed-in kitchen/POS users and by kitchen devices through the same device-secret validation the other `device_*` functions use, and writable only by an admin.

## Tasks

- T1a (S4, S6) — ticket document model + 80mm self-contained HTML + new-arrival baseline helper, with tests. Route: writer `gentle-ai-worker`. Commit: 2411c9a.
- T1b (S7) — print transport interface, browser (hidden iframe) transport and its single extension point, with tests. Route: writer `gentle-ai-worker`. Commit: 2411c9a.
- T2 (S1-S3, S8) — migration, settings RPCs, PGlite tests, settings repositories, database types. Route: writer `gentle-ai-worker`. Commit: 3f461d0 (PGlite RED 8 failed/1 passed → GREEN 9/9; repository 6/6; tsc 0).
- T3 (S1-S3, S5) — wiring: board auto-print from the arrival baseline, manual print buttons, admin settings UI, open kitchen screen on send. Route: inline. Commit: 5804c1f (focused suites 25 files / 352 tests; full suite 125 files / 1510 tests; tsc 0; lint without new findings).
- T4 (S1-S8) — README section (supported printers, how the options work, browser-print limitation) and feature close. Route: inline. Commit: the closing `docs(odd)` commit.
- T6 (S9) — `free_order_token()` returns null while S2 is on (the single primitive behind the insert trigger, `release_scheduled_orders` and the add-items re-acquisition), the tokenless UI stops mentioning the ficha, and the ticket drops the ficha line. Route: inline (migration + ticket) and writer `gentle-ai-worker` (UI). Commit: `feat(db): pause the physical fichas while the kitchen ticket prints` (PGlite RED 4 failed/1 passed → GREEN 5/5; 11 verifier probes adopted; token suite 80/80).
- T5 — verification (high risk: migration + admin guard + device-secret read) by `gentle-ai-verify` against S1-S8. Route: independent verifier. Verdict: PASS S1-S8, no blockers, branch-bound to `5804c1f`. Evidence: repo suite 125 files / 1510 tests, tsc 0, oxlint 0 errors; verifier probes 31 added on top (129 files / 1541 tests, all green) in a scratch copy; table has RLS with 0 policies and no client privileges; `get_` rejects anon; cashier write rejected with `42501` and byte-identical data; direct table update/insert rejected; device read rejects null/short/unknown/revoked secrets. Its guard probes were adopted as `supabase/tests/kitchenTicketPrintingGuards.test.ts` (12 tests).

## Advisories

- A1: delivery tickets print without a turn (`#N` only exists in the kitchen queue), matching L5 and the delivery card.
- A2: `device_kitchen_ticket_printing` answers any live device secret, including a waiter phone; it exposes only two read-only booleans and S8 only needs kitchen devices to read them.
- A3: printing is per open board: a kitchen device and a till parked on `/cocina` with the option on each print their own copy. The device that sends an order never prints, so S3 holds.
- A4: a print error banner stays until the next print attempt, not until the next reload.

## Slices

- 2411c9a ticket document + 80mm HTML + browser transport (≈600 lines, mostly tests).
- 3f461d0 settings table + guarded RPCs + repository (≈380 lines).
- 5804c1f board/orders wiring + settings UI (≈430 lines).

- cd5110f responsive fix for Pedidos abiertos (sheet variants + container-query grid, 6 files).
- 863c005 ficha pause while printing (migration, primitives, tokenless UI, ticket, docs).

One cohesive behavior, so a single review is reasonable; the three commits are the review order. The whole branch is 643 non-test plus 855 test lines, above the ~400-line single-slice guidance: if this ships as a PR, split it as printing core → settings → wiring, or chain it (T1/T2 are independent of each other).

## Log

- L1: "vamos a agregar una funcionalidad para usar inpresoras de tikets para la cocina que este la opcion de que apresca la interfaz de cocina al mandar pedidos i que valla a imprimir tiktes"
- L2: Answered "¿Qué tipo de impresora de tiques vas a usar en cocina?" → "Todavía no compramos impresora".
- L3: Answered "¿Desde qué dispositivo debe salir el tique?" → "El dispositivo de cocina al recibir el pedido".
- L4: Answered "Cuando se manda un pedido, ¿qué debe pasar con la pantalla de cocina?" → "Abrir la pantalla de cocina automáticamente".
- L5: Implementation decision: the turn printed on the ticket is the board queue position `#N` (there is no turn column in the database; `KitchenOrder` only carries `token`), passed into the ticket builder as an optional, additive `turn` option and printed like the card header. Token/ficha stays a separate line per S4.
- L6: "Aplica la migración" — `20261204120000_kitchen_ticket_printing.sql` applied to production (`producto-pizzeria`, ref `atyzyzypbikctombghet`) with `npx --yes supabase db push --remote --yes` after a dry run that listed only this file (all 71 earlier migrations were already in the remote history). Production read-only checks after the push: `rls_enabled=true`, `policies=0`, flags `false/false` (both options start off), `anon` cannot execute `get_kitchen_ticket_printing` nor `admin_set_kitchen_ticket_printing`, `anon` can execute `device_kitchen_ticket_printing`, and no table privileges for `anon`/`authenticated`.
- L7: "Vamos a hacer algo cuando se mande a imprimir, vamos a quitar las fichas porque los tickets imrpesos son los que serviran para identificar los producstos". Answers: quitar las fichas "solo cuando la impresión está prendida"; identificar el pedido por "Mesa y nombre del cliente"; los pedidos ya abiertos "siguen con su ficha hasta cerrarse".
- L8: Verification of S9: PASS, no blockers. Probes proved every allocation path goes through `free_order_token()`, the pool and the in-service unique index still hold with 50 orders, a missing settings row keeps the old behavior, grants stay closed to clients, and the printing-off baseline is byte-equivalent apart from the tokenless rendering. Advisories: (a) with the option off, an order that has no ficha (waiting scheduled or pool exhausted at 50) now shows nothing where the UI used to say `Sin ficha`; (b) layout of the responsive sheet is asserted through classes only, no browser run.
- L9: "Va aplica la migración" — `20261205120000_no_token_when_printing.sql` applied to production (dry run listed only this file), then verified read-only: the deployed `free_order_token()` body reads `kitchen_ticket_printing`, `anon`/`authenticated` cannot execute it, and production had **0 open orders** at that moment. Production also had `auto_print_tickets = true` already (turned on from the Cocina screen against the production database), so from the next order on, no ficha is assigned. Full suite on the committed state: 129 files / 1549 tests.
