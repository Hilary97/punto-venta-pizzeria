-- Kitchen ticket printing replaces the physical ficha (impresión de tiques).
--
-- The printed ticket identifies the order, so while
-- kitchen_ticket_printing.auto_print_tickets is on, no new order takes a token.
-- free_order_token() is the single primitive every allocation path goes through:
-- the orders_assign_token insert trigger, release_scheduled_orders when a
-- scheduled order enters the queue, and add_order_items when items are added to
-- an open order. Returning null from here makes all of them store null, and the
-- 1..50 pool keeps its fichas free.
--
-- Orders that were already open keep the ficha they hold until they close or are
-- delivered; switching the option off brings the allocation back immediately.
-- No column, index or constraint changes: orders.token stays nullable as it is.
--
-- Runs as one script (Supabase SQL Editor). Requires
-- 20261204120000_kitchen_ticket_printing.sql.

create or replace function public.free_order_token()
returns smallint
language sql
stable
security definer
set search_path = public
as $$
  select case
    when coalesce((select auto_print_tickets from public.kitchen_ticket_printing where id), false)
      then null::smallint
    else (
      select min(n)::smallint
      from generate_series(1, 50) as n
      where not exists (
        select 1 from public.orders o
        where o.token = n and (o.status = 'open' or (o.status = 'paid' and o.served_at is null))
      )
    )
  end
$$;

revoke all on function public.free_order_token() from public, anon, authenticated;
