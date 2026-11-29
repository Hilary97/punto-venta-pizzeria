/**
 * Hand-written Supabase database types.
 *
 * These were written by hand to match `supabase/migrations/*_init.sql`
 * because the Supabase CLI (`supabase gen types typescript`) is not
 * available in this environment. If the schema changes, update this file
 * and the migration together, or regenerate it once the CLI is available:
 *   npx supabase gen types typescript --project-id <id> > src/shared/supabase/database.types.ts
 *
 * RPC results are typed as `unknown` here on purpose: the repositories that
 * call `.rpc(...)` validate the returned JSON with a Zod schema before
 * trusting its shape, so no `any` is needed and a malformed server response
 * fails loudly instead of silently.
 */

export type UserRole = 'admin' | 'cashier' | 'waiter'
export type OrderStatus = 'open' | 'paid' | 'cancelled'
export type OrderItemType = 'product' | 'pizza'
export type PizzaSizeCode = 'chica' | 'mediana' | 'grande'
export type PizzaStyleKind = 'special' | 'custom'

interface EmptyRelationships {
  Relationships: []
}

export interface Database {
  public: {
    Tables: {
      profiles: EmptyRelationships & {
        Row: {
          id: string
          full_name: string
          role: UserRole
          created_at: string
        }
        Insert: {
          id: string
          full_name?: string
          role?: UserRole
        }
        Update: {
          full_name?: string
          role?: UserRole
        }
      }
      categories: EmptyRelationships & {
        Row: {
          id: string
          name: string
          sort_order: number
          legacy_pizza: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          sort_order?: number
          legacy_pizza?: boolean
        }
        Update: {
          name?: string
          sort_order?: number
          legacy_pizza?: boolean
        }
      }
      products: EmptyRelationships & {
        Row: {
          id: string
          category_id: string
          name: string
          price_cents: number
          active: boolean
          variants: string[]
          track_stock: boolean
          stock: number
          stock_min: number
          created_at: string
        }
        Insert: {
          id?: string
          category_id: string
          name: string
          price_cents: number
          active?: boolean
          variants?: string[]
          track_stock?: boolean
          stock?: number
          stock_min?: number
        }
        Update: {
          category_id?: string
          name?: string
          price_cents?: number
          active?: boolean
          variants?: string[]
          track_stock?: boolean
          stock?: number
          stock_min?: number
        }
      }
      cash_sessions: EmptyRelationships & {
        Row: {
          id: string
          opened_by: string
          opened_at: string
          opening_cents: number
          closed_by: string | null
          closed_at: string | null
          counted_cents: number | null
          expected_cents: number | null
          difference_cents: number | null
        }
        Insert: never
        Update: never
      }
      sales: EmptyRelationships & {
        Row: {
          id: string
          session_id: string
          cashier_id: string
          total_cents: number
          received_cents: number
          change_cents: number
          created_at: string
        }
        Insert: never
        Update: never
      }
      sale_items: EmptyRelationships & {
        Row: {
          id: string
          sale_id: string
          product_id: string | null
          product_name: string
          unit_price_cents: number
          quantity: number
        }
        Insert: never
        Update: never
      }
      returns: EmptyRelationships & {
        Row: {
          id: string
          session_id: string
          sale_id: string
          cashier_id: string
          reason: string | null
          total_cents: number
          created_at: string
        }
        Insert: never
        Update: never
      }
      return_items: EmptyRelationships & {
        Row: {
          id: string
          return_id: string
          sale_item_id: string
          quantity: number
          amount_cents: number
        }
        Insert: never
        Update: never
      }
      orders: EmptyRelationships & {
        Row: {
          id: string
          table_number: number | null
          customer_name: string | null
          status: OrderStatus
          created_by: string
          created_at: string
          paid_sale_id: string | null
          paid_at: string | null
          cancelled_at: string | null
          waiter_id: string | null
          waiter_name: string | null
          notes: string | null
        }
        Insert: never
        Update: never
      }
      order_items: EmptyRelationships & {
        Row: {
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          item_type: OrderItemType
          pizza: unknown
          notes: string | null
          variant: string | null
          station: 'pizza' | 'grill' | 'drinks' | null
          ready_at: string | null
          delivered_at: string | null
        }
        Insert: never
        Update: never
      }
      pizza_sizes: EmptyRelationships & {
        Row: {
          code: PizzaSizeCode
          name: string
          sort_order: number
          allowed_portions: number[]
        }
        Insert: {
          code: PizzaSizeCode
          name: string
          sort_order: number
          allowed_portions: number[]
        }
        Update: {
          name?: string
          sort_order?: number
          allowed_portions?: number[]
        }
      }
      pizza_styles: EmptyRelationships & {
        Row: {
          id: string
          name: string
          description: string
          kind: PizzaStyleKind
          included_ingredients: number
          fixed_ingredients: number
          charges_elaboration: boolean
          split_halves_fee_cents: number
          split_thirds_fee_cents: number
          split_quarters_fee_cents: number
          sort_order: number
          active: boolean
        }
        Insert: {
          id?: string
          name: string
          description?: string
          kind: PizzaStyleKind
          included_ingredients?: number
          fixed_ingredients?: number
          charges_elaboration?: boolean
          split_halves_fee_cents?: number
          split_thirds_fee_cents?: number
          split_quarters_fee_cents?: number
          sort_order?: number
          active?: boolean
        }
        Update: {
          name?: string
          description?: string
          kind?: PizzaStyleKind
          included_ingredients?: number
          fixed_ingredients?: number
          charges_elaboration?: boolean
          split_halves_fee_cents?: number
          split_thirds_fee_cents?: number
          split_quarters_fee_cents?: number
          sort_order?: number
          active?: boolean
        }
      }
      pizza_style_prices: EmptyRelationships & {
        Row: {
          style_id: string
          size_code: PizzaSizeCode
          price_cents: number
        }
        Insert: {
          style_id: string
          size_code: PizzaSizeCode
          price_cents: number
        }
        Update: {
          price_cents?: number
        }
      }
      pizza_ingredients: EmptyRelationships & {
        Row: {
          id: string
          name: string
          sort_order: number
          active: boolean
        }
        Insert: {
          id?: string
          name: string
          sort_order?: number
          active?: boolean
        }
        Update: {
          name?: string
          sort_order?: number
          active?: boolean
        }
      }
      pizza_extras: EmptyRelationships & {
        Row: {
          id: string
          name: string
          price_cents: number
          sort_order: number
          active: boolean
        }
        Insert: {
          id?: string
          name: string
          price_cents: number
          sort_order?: number
          active?: boolean
        }
        Update: {
          name?: string
          price_cents?: number
          sort_order?: number
          active?: boolean
        }
      }
      pizza_settings: EmptyRelationships & {
        Row: {
          id: boolean
          extra_ingredient_cents: number
          split_halves_fee_cents: number
          split_thirds_fee_cents: number
          split_quarters_fee_cents: number
        }
        Insert: {
          id?: boolean
          extra_ingredient_cents: number
          split_halves_fee_cents?: number
          split_thirds_fee_cents?: number
          split_quarters_fee_cents?: number
        }
        Update: {
          extra_ingredient_cents?: number
          split_halves_fee_cents?: number
          split_thirds_fee_cents?: number
          split_quarters_fee_cents?: number
        }
      }
      kitchen_ticket_printing: EmptyRelationships & {
        Row: {
          id: boolean
          auto_open_kitchen: boolean
          auto_print_tickets: boolean
          updated_at: string
        }
        // Fully revoked: read and written only through the functions below.
        Insert: never
        Update: never
      }
      supplies: EmptyRelationships & {
        Row: {
          id: string
          name: string
          unit: string
          stock: number | string
          stock_min: number | string
          active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          unit: string
          stock_min?: number
          active?: boolean
        }
        Update: {
          name?: string
          unit?: string
          stock_min?: number
          active?: boolean
        }
      }
      supply_movements: EmptyRelationships & {
        Row: {
          id: string
          supply_id: string
          kind: 'purchase' | 'count'
          quantity: number | string
          cost_cents: number | null
          stock_after: number | string
          created_by: string | null
          created_at: string
        }
        Insert: never
        Update: never
      }
    }
    Views: Record<string, never>
    Functions: {
      open_cash_session: {
        Args: { p_opening_cents: number }
        Returns: unknown
      }
      create_sale: {
        Args: { p_items: unknown; p_received_cents: number }
        Returns: unknown
      }
      create_return: {
        Args: { p_sale_id: string; p_items: unknown; p_reason: string | null }
        Returns: unknown
      }
      get_cash_summary: {
        Args: { p_session_id: string }
        Returns: unknown
      }
      delete_closed_cash_session: {
        Args: { p_session_id: string }
        Returns: unknown
      }
      close_cash_session: {
        Args: { p_counted_cents: number }
        Returns: unknown
      }
      create_order: {
        Args: {
          p_table_number: number | null
          p_customer_name: string | null
          p_items: unknown
          p_notes?: string | null
          p_scheduled_for?: string | null
          p_service?: string | null
        }
        Returns: unknown
      }
      set_order_notes: {
        Args: { p_order_id: string; p_notes: string | null }
        Returns: unknown
      }
      quote_order: { Args: { p_order_id: string }; Returns: unknown }
      admin_list_waiters: { Args: Record<string, never>; Returns: unknown }
      admin_create_waiter: { Args: { p_full_name: string; p_pin: string }; Returns: unknown }
      admin_update_waiter: {
        Args: { p_waiter_id: string; p_full_name: string; p_active: boolean }
        Returns: unknown
      }
      admin_reset_waiter_pin: { Args: { p_waiter_id: string; p_pin: string }; Returns: unknown }
      admin_unlock_waiter: { Args: { p_waiter_id: string }; Returns: unknown }
      admin_register_device: { Args: { p_name: string; p_kind?: string }; Returns: unknown }
      admin_list_devices: { Args: Record<string, never>; Returns: unknown }
      admin_revoke_device: { Args: { p_device_id: string }; Returns: unknown }
      admin_delete_waiter: { Args: { p_waiter_id: string }; Returns: unknown }
      admin_delete_device: { Args: { p_device_id: string }; Returns: unknown }
      admin_record_supply_purchase: {
        Args: { p_supply_id: string; p_quantity: number; p_cost_cents: number }
        Returns: unknown
      }
      admin_count_supply: { Args: { p_supply_id: string; p_counted: number }; Returns: unknown }
      admin_list_supply_purchases: { Args: { p_from: string; p_to: string }; Returns: unknown }
      admin_receive_stock: { Args: { p_product_id: string; p_quantity: number }; Returns: unknown }
      admin_count_stock: { Args: { p_product_id: string; p_stock: number }; Returns: unknown }
      device_info: { Args: { p_device_secret: string }; Returns: unknown }
      device_list_waiters: { Args: { p_device_secret: string }; Returns: unknown }
      device_start_shift: {
        Args: { p_device_secret: string; p_waiter_id: string; p_pin: string }
        Returns: unknown
      }
      device_get_shift: {
        Args: { p_device_secret: string; p_shift_token: string }
        Returns: unknown
      }
      device_end_shift: {
        Args: { p_device_secret: string; p_shift_token: string }
        Returns: unknown
      }
      device_list_catalog: { Args: { p_device_secret: string }; Returns: unknown }
      device_list_popular_pizzas: { Args: { p_device_secret: string }; Returns: unknown }
      list_popular_pizzas: { Args: Record<PropertyKey, never>; Returns: unknown }
      device_list_popular_picks: { Args: { p_device_secret: string }; Returns: unknown }
      list_popular_picks: { Args: Record<PropertyKey, never>; Returns: unknown }
      admin_list_quick_pizzas: { Args: Record<PropertyKey, never>; Returns: unknown }
      admin_add_quick_pizza: { Args: { p_config: unknown }; Returns: unknown }
      admin_delete_quick_pizza: { Args: { p_id: string }; Returns: unknown }
      admin_move_quick_pizza: { Args: { p_id: string; p_direction: number }; Returns: unknown }
      admin_list_note_shortcuts: { Args: { p_scope: string }; Returns: unknown }
      admin_add_note_shortcut: { Args: { p_scope: string; p_label: string }; Returns: unknown }
      admin_list_category_note_shortcuts: { Args: { p_category_id: string }; Returns: unknown }
      admin_add_category_note_shortcut: { Args: { p_category_id: string; p_label: string }; Returns: unknown }
      admin_delete_note_shortcut: { Args: { p_id: string }; Returns: unknown }
      admin_move_note_shortcut: { Args: { p_id: string; p_direction: number }; Returns: unknown }
      list_note_shortcuts: { Args: Record<PropertyKey, never>; Returns: unknown }
      device_list_note_shortcuts: { Args: { p_device_secret: string }; Returns: unknown }
      admin_set_pizza_dough: { Args: { p_size_code: string; p_prepared: number }; Returns: unknown }
      admin_list_pizza_dough: { Args: Record<PropertyKey, never>; Returns: unknown }
      admin_save_pizza_style: {
        Args: {
          p_style_id: string | null
          p_name: string
          p_description: string
          p_kind: PizzaStyleKind
          p_included_ingredients: number
          p_sort_order: number
          p_active: boolean
          p_prices: Partial<Record<PizzaSizeCode, number>>
          p_charges_elaboration?: boolean | null
          p_split_fees?: { halves: number; thirds: number; quarters: number } | null
        }
        Returns: unknown
      }
      get_order_settings: { Args: Record<PropertyKey, never>; Returns: unknown }
      admin_set_scheduled_lead_minutes: { Args: { p_minutes: number }; Returns: unknown }
      list_pizza_dough_left: { Args: Record<PropertyKey, never>; Returns: unknown }
      device_list_open_orders: { Args: { p_device_secret: string }; Returns: unknown }
      device_create_order: {
        Args: {
          p_device_secret: string
          p_shift_token: string
          p_table_number: number | null
          p_customer_name: string | null
          p_items: unknown
          p_notes?: string | null
          p_scheduled_for?: string | null
          p_service?: string | null
        }
        Returns: unknown
      }
      device_set_order_notes: {
        Args: {
          p_device_secret: string
          p_shift_token: string
          p_order_id: string
          p_notes: string | null
        }
        Returns: unknown
      }
      device_add_order_items: {
        Args: {
          p_device_secret: string
          p_shift_token: string
          p_order_id: string
          p_items: unknown
        }
        Returns: unknown
      }
      device_cancel_order: {
        Args: { p_device_secret: string; p_shift_token: string; p_order_id: string }
        Returns: unknown
      }
      device_list_kitchen_orders: { Args: { p_device_secret: string }; Returns: unknown }
      device_mark_station_ready: {
        Args: { p_device_secret: string; p_order_id: string; p_line_ids: string[] }
        Returns: unknown
      }
      device_list_ready_orders: {
        Args: { p_device_secret: string; p_shift_token: string }
        Returns: unknown
      }
      device_mark_delivered: {
        Args: { p_device_secret: string; p_shift_token: string; p_order_id: string; p_line_ids: string[] }
        Returns: unknown
      }
      list_kitchen_orders: { Args: { p_station: string }; Returns: unknown }
      kitchen_enabled: { Args: Record<PropertyKey, never>; Returns: unknown }
      set_kitchen_enabled: { Args: { p_enabled: boolean }; Returns: unknown }
      get_kitchen_ticket_printing: { Args: Record<PropertyKey, never>; Returns: unknown }
      admin_set_kitchen_ticket_printing: {
        Args: { p_auto_open_kitchen: boolean; p_auto_print_tickets: boolean }
        Returns: unknown
      }
      device_kitchen_ticket_printing: { Args: { p_device_secret: string }; Returns: unknown }
      mark_station_ready: {
        Args: { p_order_id: string; p_station: string; p_line_ids: string[] }
        Returns: unknown
      }
      list_ready_orders: { Args: Record<string, never>; Returns: unknown }
      mark_delivered: { Args: { p_order_id: string; p_line_ids: string[] }; Returns: unknown }
      add_order_items: {
        Args: { p_order_id: string; p_items: unknown }
        Returns: unknown
      }
      cancel_order: {
        Args: { p_order_id: string }
        Returns: unknown
      }
      pay_order: {
        Args: { p_order_id: string; p_received_cents: number }
        Returns: unknown
      }
      list_session_sale_orders: {
        Args: { p_session_id: string }
        Returns: {
          sale_id: string
          customer_name: string | null
          table_number: number | null
          waiter_name: string | null
        }[]
      }
    }
  }
}
