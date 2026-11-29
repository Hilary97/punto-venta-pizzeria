-- Kitchen ticket printing options (impresión de tiques de cocina).
--
--   * kitchen_ticket_printing (single row, both flags off). Read with
--     get_kitchen_ticket_printing() by signed-in kitchen/POS users and with
--     device_kitchen_ticket_printing(p_device_secret) by authorized devices
--     (same device-secret validation as the other device_* RPCs); only an
--     admin changes it with admin_set_kitchen_ticket_printing().
--   * auto_open_kitchen: the signed-in orders workspace opens the kitchen
--     screen (/cocina) after an order is sent successfully.
--   * auto_print_tickets: the kitchen board prints one 80mm ticket per order
--     that arrives while the board is open (never on the device that sent
--     the order, so a single ticket is printed per order).
--
-- The frontend reads these flags; the actual opening/printing is client
-- behavior on top of them. The table itself is fully revoked: everything
-- goes through the functions below.
--
-- Runs as one script (Supabase SQL Editor).

create table if not exists public.kitchen_ticket_printing (
  id boolean primary key default true check (id),
  auto_open_kitchen boolean not null default false,
  auto_print_tickets boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.kitchen_ticket_printing (id) values (true)
on conflict (id) do nothing;

-- Read and written only through the functions below.
alter table public.kitchen_ticket_printing enable row level security;
revoke all on public.kitchen_ticket_printing from public, anon, authenticated;

create or replace function public.get_kitchen_ticket_printing()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  return (
    select jsonb_build_object('auto_open_kitchen', auto_open_kitchen, 'auto_print_tickets', auto_print_tickets)
    from public.kitchen_ticket_printing where id
  );
end;
$$;

create or replace function public.admin_set_kitchen_ticket_printing(
  p_auto_open_kitchen boolean,
  p_auto_print_tickets boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede cambiar las opciones de impresión de cocina.' using errcode = '42501';
  end if;

  if p_auto_open_kitchen is null or p_auto_print_tickets is null then
    raise exception 'Indica las opciones de impresión de cocina.';
  end if;

  update public.kitchen_ticket_printing
  set auto_open_kitchen = p_auto_open_kitchen,
      auto_print_tickets = p_auto_print_tickets,
      updated_at = now()
  where id;

  return jsonb_build_object('auto_open_kitchen', p_auto_open_kitchen, 'auto_print_tickets', p_auto_print_tickets);
end;
$$;

create or replace function public.device_kitchen_ticket_printing(p_device_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device public.order_devices;
begin
  v_device := public.resolve_order_device(p_device_secret);

  return (
    select jsonb_build_object('auto_open_kitchen', auto_open_kitchen, 'auto_print_tickets', auto_print_tickets)
    from public.kitchen_ticket_printing where id
  );
end;
$$;

revoke all on function public.get_kitchen_ticket_printing() from public, anon;
grant execute on function public.get_kitchen_ticket_printing() to authenticated;

revoke all on function public.admin_set_kitchen_ticket_printing(boolean, boolean) from public, anon;
grant execute on function public.admin_set_kitchen_ticket_printing(boolean, boolean) to authenticated;

revoke all on function public.device_kitchen_ticket_printing(text) from public;
grant execute on function public.device_kitchen_ticket_printing(text) to anon, authenticated;
