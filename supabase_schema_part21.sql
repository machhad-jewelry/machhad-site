-- ═══ شغّل هذا الملف كاملًا مرة واحدة في Supabase ← SQL Editor ═══
-- يجمع كل ما لم يُطبَّق بعد (part19 المصحّح + part20) مع إضافات التطوير الشامل.
-- إضافة فقط: لا يحذف ولا يعدّل أي منتج أو طلب أو حساب، وآمن لإعادة التشغيل.

-- 1) إعدادات النافذة التسويقية وواجهة المتجر (شريط الأسعار، الواجهة الرئيسية، الأقسام، التواصل، السياسات)
alter table public.site_settings add column if not exists marketing_popup jsonb;
alter table public.site_settings add column if not exists storefront jsonb;

-- 2) الأكثر مبيعًا: مجموع القطع المباعة فقط، بدون أي بيانات زبائن أو أسعار
create or replace function public.get_best_sellers(p_limit integer default 10)
returns table (product_id text, sold bigint) as $$
  select oi.product_id::text, sum(oi.qty)::bigint as sold
  from order_items oi
  join orders o on o.id = oi.order_id
  where coalesce(o.status, 'pending') <> 'cancelled'
  group by oi.product_id
  having sum(oi.qty) >= 2
  order by sold desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$ language sql stable security definer set search_path = public, pg_temp;
revoke execute on function public.get_best_sellers(integer) from public;
grant execute on function public.get_best_sellers(integer) to anon, authenticated;

-- 3) طلبات "صمّم قطعتك": يكتبها الزبون عبر الدالة فقط، ويقرأها المشرف صاحب صلاحية المبيعات
create table if not exists public.design_requests (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'quoted', 'done', 'cancelled')),
  customer_id uuid,
  customer_name text not null,
  customer_phone text not null,
  country text,
  piece text not null,
  engraving text not null,
  metal text not null,
  purity text not null,
  font text,
  notes text,
  image text,
  lang text
);
create index if not exists design_requests_created on public.design_requests (created_at desc);
alter table public.design_requests enable row level security;
revoke all on public.design_requests from anon, authenticated;
grant select on public.design_requests to authenticated;
grant update (status) on public.design_requests to authenticated;
drop policy if exists "design_requests admin read" on public.design_requests;
create policy "design_requests admin read" on public.design_requests for select
  to authenticated using (has_permission('sales'));
drop policy if exists "design_requests admin update" on public.design_requests;
create policy "design_requests admin update" on public.design_requests for update
  to authenticated using (has_permission('sales')) with check (has_permission('sales'));

create or replace function public.submit_design_request(p jsonb) returns bigint as $$
declare
  v_id bigint;
  v_phone text := regexp_replace(coalesce(p->>'phone', ''), '[^0-9+]', '', 'g');
  v_image text := nullif(p->>'image', '');
begin
  if length(trim(coalesce(p->>'name', ''))) not between 1 and 120
     or length(v_phone) not between 7 and 20
     or length(trim(coalesce(p->>'text', ''))) not between 1 and 60
     or coalesce(p->>'piece', '') not in ('necklace', 'ring', 'bracelet', 'earrings', 'other')
     or coalesce(p->>'metal', '') not in ('gold', 'silver')
     or coalesce(p->>'purity', '') not in ('18', '21', '22', '24', '925', '999')
     or length(coalesce(p->>'notes', '')) > 1000 then
    raise exception 'invalid_request';
  end if;
  if v_image is not null and (length(v_image) > 900000 or v_image !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') then
    raise exception 'invalid_image';
  end if;
  -- حماية من الإغراق: 3 طلبات بالساعة لنفس الرقم، و100 يوميًا للموقع كله
  if (select count(*) from design_requests where customer_phone = v_phone and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from design_requests where created_at > now() - interval '1 day') >= 100 then
    raise exception 'rate_limited';
  end if;
  insert into design_requests (customer_id, customer_name, customer_phone, country, piece, engraving, metal, purity, font, notes, image, lang)
  values (auth.uid(), trim(p->>'name'), v_phone, left(p->>'country', 40), p->>'piece', trim(p->>'text'), p->>'metal', p->>'purity',
          left(p->>'font', 40), nullif(trim(coalesce(p->>'notes', '')), ''), v_image, left(p->>'lang', 5))
  returning id into v_id;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.submit_design_request(jsonb) from public;
grant execute on function public.submit_design_request(jsonb) to anon, authenticated;

-- 4) الإصلاحات الأمنية من part19 (كان فيه خطأ كتابة بالسطر 97 يوقف تنفيذه — صُحّح)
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

notify pgrst, 'reload schema';

-- للتأكد: يجب أن يظهر سطر واحد فيه أربع قيم true
select
  exists (select 1 from information_schema.columns where table_name = 'site_settings' and column_name = 'storefront') as settings_ok,
  to_regclass('public.design_requests') is not null as requests_ok,
  to_regprocedure('public.get_best_sellers(integer)') is not null as best_sellers_ok,
  to_regclass('public.custom_design_requests') is not null as security_ok;
