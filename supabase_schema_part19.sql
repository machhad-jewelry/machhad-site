-- إصلاحات أمنية (فحص 2026-12-12). إضافة فقط — لا تحذف أي جدول أو عمود قديم، وآمنة لإعادة التشغيل.
--
-- 1) custom_design_requests: سجلّ محاولات "التصميم الخاص" تستخدمه وظيفة generate-custom-design لفرض
--    حد لكل مستخدم بالساعة + سقف يومي عام. RLS مفعّل بدون أي سياسة = لا وصول إطلاقًا من المتصفح؛
--    الوظيفة وحدها (service_role) تقرأ وتكتب فيه.
-- 2) place_order: المندوب (rep) صار يُؤخذ من الصنف نفسه بقاعدة البيانات، مش من قيمة يرسلها المتصفح —
--    كان بإمكان أي زبون ينسب طلبه لأي مندوب (يؤثر على تقارير/عمولات المندوبين).
-- 3) تثبيت search_path لكل دوال security definer — يمنع تنفيذها بمسار بحث يتحكم فيه المتصل.

create table if not exists custom_design_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists custom_design_requests_user_time on custom_design_requests (user_id, created_at);
create index if not exists custom_design_requests_time on custom_design_requests (created_at);
alter table custom_design_requests enable row level security;
revoke all on custom_design_requests from anon, authenticated;

create or replace function place_order(
  p_id text,
  p_country text,
  p_payment text,
  p_customer_name text,
  p_customer_phone text,
  p_items jsonb
) returns bigint as $$
declare
  item jsonb;
  prod record;
  gram record;
  v_qty int;
  v_price numeric;
  v_rate numeric;
  v_invoice_number bigint;
  v_last_order_at timestamptz;
begin
  select max(created_at) into v_last_order_at from orders where customer_id = auth.uid();
  if v_last_order_at is not null and now() - v_last_order_at < interval '30 seconds' then
    raise exception 'rate_limited: please wait a moment before placing another order';
  end if;

  select * into gram from metal_gram_prices where id = 1;

  insert into orders (id, country, payment, customer_name, customer_phone, customer_id)
  values (p_id, p_country, p_payment, p_customer_name, p_customer_phone, auth.uid())
  returning invoice_number into v_invoice_number;

  for item in select * from jsonb_array_elements(p_items) loop
    v_qty := (item->>'qty')::int;
    if v_qty is null or v_qty <= 0 then
      raise exception 'invalid quantity for item %', item->>'id';
    end if;

    -- قفل صف الصنف (for update) لمنع بيع نفس القطعة الأخيرة لزبونين بنفس اللحظة (overselling)
    select * into prod from products where id = (item->>'id') for update;
    if not found then
      raise exception 'product % not found', item->>'id';
    end if;

    if prod.stock < v_qty then
      raise exception 'insufficient stock for product %', prod.id;
    end if;

    if prod.sale_method = 'weight' then
      if prod.metal_type = 'gold' then
        v_rate := case prod.gold_karat
          when 18 then gram.gold_18
          when 21 then gram.gold_21
          when 22 then gram.gold_22
          else 0
        end;
      elsif prod.metal_type = 'silver' then
        v_rate := case prod.silver_type
          when 'male' then gram.silver_male
          when 'female' then gram.silver_female
          else 0
        end;
      else
        v_rate := 0;
      end if;
      v_price := coalesce(prod.weight_grams, 0) * coalesce(v_rate, 0);
      if v_price <= 0 then
        raise exception 'no valid gram rate configured for product %', prod.id;
      end if;
    else
      v_price := prod.price;
    end if;

    -- ملاحظة: خصم المخزون يصير تلقائيًا عبر trigger موجود أصلًا (trg_decrement_stock على order_items)
    insert into order_items (order_id, product_id, qty, size, price, cost, rep, size_note)
    values (p_id, prod.id, v_qty, item->>'size', v_price, prod.cost, prod.rep, nullif(item->>'size_note', ''));
  end loop;

  return v_invoice_number;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

revoke execute on function place_order(text, text, text, text, text, jsonb) from public;
revoke execute on function place_order(text, text, text, text, text, jsonb) from anon;
grant execute on function place_order(text, text, text, text, text, jsonb) to authenticated;

-- 3) search_path ثابت لباقي دوال security definer (تتخطى أي دالة غير موجودة بهالمشروع)
do $$
declare
  sig text;
begin
  foreach sig in array array[
    'decrement_product_stock()',
    'increment_product_view(text)',
    'link_past_orders_by_phone(text)',
    'track_product_view(text, text)',
    'get_recommended_products(text, integer)',
    'get_trending_products(integer)',
    'get_recently_viewed(text, integer)',
    'increment_site_visit()',
    'has_delivered_order(text)',
    'place_pos_order(text, text, text, text, jsonb, text, numeric, jsonb)'
  ] loop
    if to_regprocedure(sig) is not null then
      execute format('alter function %s set search_path = public, pg_temp', sig);
    end if;
  end loop;
end $$;
