-- المنتجات متعددة الخيارات (أسماء، أحرف، مقاسات، ألوان...). إضافة فقط: لا يحذف ولا يغيّر أي منتج أو طلب موجود. آمن لإعادة التشغيل.
--   • المنتج الرئيسي يبقى صفًا عاديًا بجدول products، وكل اسم/تركيبة صف مستقل بجدول product_variants (كود، باركود، صور، سعر، وزن، مخزون)
--   • مخزون المنتج الرئيسي = مجموع مخزون خياراته المفعّلة، تحسبه القاعدة نفسها. لذلك القوائم والفلاتر والتوصيات تعمل كما هي
--   • لا كتابة مباشرة على الخيارات من المتصفح: الحفظ عبر save_product_variants فقط، وتشترط صلاحية المنتجات
--   • السعر والمخزون عند الشراء يُقرآن هنا على الخادم. الطلب يحفظ معرّف الخيار واسمه وكوده وصورته وقت الشراء
--   • إلغاء الطلب يعيد الكمية إلى الخيار (أو الصنف) نفسه، والتراجع عن الإلغاء يخصمها من جديد

alter table public.products add column if not exists has_variants boolean not null default false;
alter table public.products add column if not exists variant_options jsonb not null default '[]'::jsonb; -- [{key, name:{ar,en,fr}}]

create table if not exists public.product_variants (
  id text primary key check (id ~ '^[A-Za-z0-9-]{3,60}$'),
  product_id text not null references public.products(id) on delete cascade,
  values jsonb not null,                    -- {مفتاح الخيار: {ar,en,fr}}
  combo text not null,                      -- تُحسب من values: تمنع تكرار الاسم نفسه داخل المنتج
  sku text not null,
  barcode text,
  images text[] not null default '{}',
  thumbnails text[] not null default '{}',
  originals text[] not null default '{}',
  stock integer not null default 0 constraint variant_stock_positive check (stock >= 0),
  weight_grams numeric check (weight_grams > 0),
  price numeric check (price > 0),          -- فارغ = سعر المنتج الرئيسي
  original_price numeric check (original_price > 0),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint variant_sku_unique unique (sku) deferrable,
  constraint variant_barcode_unique unique (barcode) deferrable,
  constraint variant_combo_unique unique (product_id, combo) deferrable
);
create index if not exists product_variants_product on public.product_variants (product_id, sort_order);
alter table public.product_variants enable row level security;
revoke all on public.product_variants from public, anon, authenticated;
grant select on public.product_variants to authenticated;
drop policy if exists "variants_admin_read" on public.product_variants;
create policy "variants_admin_read" on public.product_variants for select to authenticated using (is_any_admin());

alter table public.order_items add column if not exists variant_id text;
alter table public.order_items add column if not exists variant_label jsonb;
alter table public.order_items add column if not exists sku text;
alter table public.order_items add column if not exists variant_image text;
-- هل عادت الكمية إلى المخزون؟ cancel = بإلغاء الطلب، item = أرجعها المشرف وحدها
alter table public.order_items add column if not exists returned_by text check (returned_by in ('cancel', 'item'));

-- الطلبات الملغاة قبل هذا التحديث: كميتها لم تعد آليًا، ونبقيها كما هي (returned_by فارغ)

create or replace function public.variant_label(p_options jsonb, p_values jsonb) returns jsonb as $$
  select jsonb_build_object('ar', string_agg(coalesce(nullif(v->>'ar', ''), nullif(v->>'en', ''), v->>'fr'), ' · ' order by n),
                            'en', string_agg(coalesce(nullif(v->>'en', ''), nullif(v->>'fr', ''), v->>'ar'), ' · ' order by n),
                            'fr', string_agg(coalesce(nullif(v->>'fr', ''), nullif(v->>'en', ''), v->>'ar'), ' · ' order by n))
  from (select p_values->(o->>'key') as v, n from jsonb_array_elements(p_options) with ordinality as t(o, n)) x where v is not null;
$$ language sql immutable set search_path = public, pg_temp;

-- مخزون المنتج الرئيسي دائمًا من خياراته، حتى لو أرسلت شاشة قديمة رقمًا آخر. وباركوده لا يتكرر مع كود أو باركود أي خيار
create or replace function public.product_variants_sync() returns trigger as $$
begin
  if new.has_variants then
    new.stock := coalesce((select sum(stock) from product_variants where product_id = new.id and active), 0);
  end if;
  if new.barcode is not null and (tg_op = 'INSERT' or new.barcode is distinct from old.barcode)
     and exists (select 1 from product_variants where upper(new.barcode) in (sku, upper(barcode))) then
    raise exception 'barcode_taken: %', new.barcode using errcode = '23505';
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
drop trigger if exists trg_product_variants_sync on public.products;
create trigger trg_product_variants_sync before insert or update on public.products for each row execute function public.product_variants_sync();

create or replace function public.variant_stock_changed() returns trigger as $$
begin
  update products set stock = stock where id = coalesce(new.product_id, old.product_id) and has_variants;
  return null;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
drop trigger if exists trg_variant_stock_changed on public.product_variants;
create trigger trg_variant_stock_changed after insert or delete or update of stock, active on public.product_variants for each row execute function public.variant_stock_changed();

-- حفظ كل خيارات منتج دفعة واحدة (كلها أو لا شيء)
-- stock_base: المخزون الذي رآه المشرف عند فتح الشاشة. نطبّق الفرق فقط، فلا تضيع عملية بيع حصلت أثناء التعديل
create or replace function public.save_product_variants(p_product_id text, p_variants jsonb) returns setof public.product_variants as $$
declare
  prod products%rowtype;
  v jsonb;
  n int := 0;
  v_id text;
  v_values jsonb;
  v_combo text;
  v_stock int;
  v_base int;
  v_price numeric;
  v_original numeric;
  cur product_variants%rowtype;
begin
  select * into prod from products where id = p_product_id for update;
  -- صاحب صلاحية "إضافة" وحدها يحفظ خيارات منتج أضافه للتو فقط
  if not (has_permission('manage') or (has_permission('add') and prod.created_at > now() - interval '1 hour'
          and not exists (select 1 from product_variants where product_id = p_product_id))) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if prod.id is null or not prod.has_variants then raise exception 'product_not_variable'; end if;
  if coalesce(jsonb_typeof(p_variants), '') <> 'array' or jsonb_array_length(p_variants) not between 1 and 500 then raise exception 'invalid_variants'; end if;
  if coalesce(jsonb_typeof(prod.variant_options), '') <> 'array' or jsonb_array_length(prod.variant_options) not between 1 and 5 then raise exception 'invalid_options'; end if;

  set constraints all deferred;
  delete from product_variants where product_id = p_product_id and id not in (select x->>'id' from jsonb_array_elements(p_variants) x where x->>'id' is not null);

  for v in select * from jsonb_array_elements(p_variants) loop
    n := n + 1;
    v_id := v->>'id';
    select jsonb_object_agg(o->>'key', jsonb_build_object('ar', left(trim(coalesce(v->'values'->(o->>'key')->>'ar', '')), 60),
             'en', left(trim(coalesce(v->'values'->(o->>'key')->>'en', '')), 60), 'fr', left(trim(coalesce(v->'values'->(o->>'key')->>'fr', '')), 60))),
           string_agg(lower(coalesce(nullif(trim(v->'values'->(o->>'key')->>'ar'), ''), nullif(trim(v->'values'->(o->>'key')->>'en'), ''), trim(v->'values'->(o->>'key')->>'fr'))), '|' order by k)
      into v_values, v_combo from jsonb_array_elements(prod.variant_options) with ordinality as t(o, k);
    if exists (select 1 from jsonb_each(v_values) e where coalesce(e.value->>'ar', '') || (e.value->>'en') || (e.value->>'fr') = '') then raise exception 'variant_name_required'; end if;
    if coalesce(upper(trim(v->>'sku')), '') !~ '^[A-Z0-9][A-Z0-9._-]{0,39}$' then raise exception 'bad_sku: %', v->>'sku'; end if;
    if nullif(trim(v->>'barcode'), '') is not null and trim(v->>'barcode') !~ '^[0-9A-Za-z-]{1,40}$' then raise exception 'bad_barcode: %', v->>'barcode'; end if;
    v_stock := (v->>'stock')::int;
    v_price := nullif(v->>'price', '')::numeric;
    v_original := nullif(v->>'original_price', '')::numeric;
    if v_stock is null or v_stock not between 0 and 100000 then raise exception 'bad_stock'; end if;
    if v_price <= 0 or (v_original is not null and (v_price is null or v_original <= v_price)) then raise exception 'bad_price'; end if;
    if jsonb_array_length(coalesce(v->'images', '[]')) > 10
       or exists (select 1 from jsonb_array_elements_text(coalesce(v->'images', '[]') || coalesce(v->'thumbnails', '[]')) u where u !~ '^https?://' or length(u) > 600) then
      raise exception 'bad_images';
    end if;

    select * into cur from product_variants where id = v_id;
    if found then
      if cur.product_id <> p_product_id then raise exception 'invalid_variants'; end if;
      v_base := coalesce((v->>'stock_base')::int, cur.stock);
      v_stock := greatest(0, cur.stock + v_stock - v_base);
    end if;

    insert into product_variants (id, product_id, values, combo, sku, barcode, images, thumbnails, originals, stock, weight_grams, price, original_price, active, sort_order)
    values (v_id, p_product_id, v_values, v_combo, upper(trim(v->>'sku')), nullif(trim(v->>'barcode'), ''),
      array(select jsonb_array_elements_text(coalesce(v->'images', '[]'))), array(select coalesce(x, '') from jsonb_array_elements_text(coalesce(v->'thumbnails', '[]')) x),
      array(select coalesce(x, '') from jsonb_array_elements_text(coalesce(v->'originals', '[]')) x),
      v_stock, nullif(v->>'weight_grams', '')::numeric, v_price, v_original, coalesce((v->>'active')::boolean, true), n)
    on conflict (id) do update set values = excluded.values, combo = excluded.combo, sku = excluded.sku, barcode = excluded.barcode, images = excluded.images,
      thumbnails = excluded.thumbnails, originals = excluded.originals, stock = excluded.stock, weight_grams = excluded.weight_grams, price = excluded.price,
      original_price = excluded.original_price, active = excluded.active, sort_order = excluded.sort_order;
  end loop;

  set constraints all immediate;
  if exists (select 1 from product_variants a join products p on upper(p.barcode) in (a.sku, upper(a.barcode)) where a.product_id = p_product_id)
     or exists (select 1 from product_variants a join product_variants b on b.id <> a.id and upper(a.barcode) = b.sku or b.id <> a.id and a.sku = upper(b.barcode) where a.product_id = p_product_id) then
    raise exception 'barcode_taken' using errcode = '23505';
  end if;
  return query select * from product_variants where product_id = p_product_id order by sort_order;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- ما يراه الزبون: الخيارات المفعّلة لمنتج ظاهر فقط
create or replace view public.product_variants_public as
  select v.id, v.product_id, v.values, v.sku, v.barcode, v.images, v.thumbnails, v.stock, v.weight_grams, v.price, v.original_price, v.sort_order
  from product_variants v join products p on p.id = v.product_id
  where v.active and p.has_variants and p.hidden = false;
revoke all on public.product_variants_public from public, anon, authenticated;
grant select on public.product_variants_public to anon, authenticated;

create or replace view public.products_public as
  select id, cat, color, name_ar, name_en, name_fr, mat_ar, mat_en, mat_fr,
         desc_ar, desc_en, desc_fr, price, original_price, stock, sizes, images,
         countries, barcode, views, sale_method, weight_grams, metal_type, gold_karat,
         silver_type, created_at, bead_count, bead_size, featured, thumbnails, has_variants, variant_options
  from products
  where hidden = false;

create or replace view public.order_items_customer as
  select oi.id, oi.order_id, oi.product_id, oi.qty, oi.size, oi.price, oi.size_note, oi.variant_id, oi.variant_label, oi.sku, oi.variant_image
  from order_items oi
  join orders o on o.id = oi.order_id
  where o.customer_id = auth.uid();

-- الخصم: من الخيار نفسه، والقاعدة ترفض أي كمية تتجاوز مخزونه. الأصناف العادية كما كانت
create or replace function public.decrement_product_stock() returns trigger as $$
begin
  if new.variant_id is not null then
    update product_variants set stock = stock - new.qty where id = new.variant_id;
  elsif new.product_id is not null then
    if exists (select 1 from products where id = new.product_id and has_variants) then raise exception 'variant_required for product %', new.product_id; end if;
    update products set stock = greatest(stock - new.qty, 0) where id = new.product_id;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- الإلغاء يعيد الكمية مرة واحدة فقط، والتراجع عنه يخصمها من جديد ويُرفض إن لم يعد المخزون يكفي
create or replace function public.order_status_stock() returns trigger as $$
declare it record;
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    for it in select * from order_items where order_id = new.id and returned_by is null order by product_id, variant_id loop
      if it.variant_id is not null then update product_variants set stock = stock + it.qty where id = it.variant_id;
      else update products set stock = stock + it.qty where id = it.product_id and not has_variants; end if;
      update order_items set returned_by = 'cancel' where id = it.id;
    end loop;
  elsif old.status = 'cancelled' and new.status is distinct from 'cancelled' then
    for it in select * from order_items where order_id = new.id and returned_by = 'cancel' order by product_id, variant_id loop
      if it.variant_id is not null then update product_variants set stock = stock - it.qty where id = it.variant_id and stock >= it.qty;
      else update products set stock = stock - it.qty where id = it.product_id and not has_variants and stock >= it.qty; end if;
      if not found then raise exception 'insufficient stock for item %', it.id; end if;
      update order_items set returned_by = null where id = it.id;
    end loop;
  end if;
  return null;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
drop trigger if exists trg_order_status_stock on public.orders;
create trigger trg_order_status_stock after update of status on public.orders for each row execute function public.order_status_stock();

-- إرجاع قطعة واحدة من طلب غير ملغى إلى مخزونها
create or replace function public.return_order_item(p_item bigint) returns boolean as $$
declare it order_items%rowtype;
begin
  if not has_permission('sales') then raise exception 'forbidden' using errcode = '42501'; end if;
  select oi.* into it from order_items oi join orders o on o.id = oi.order_id where oi.id = p_item and o.status <> 'cancelled' for update;
  if not found or it.returned_by is not null then return false; end if;
  if it.variant_id is not null then update product_variants set stock = stock + it.qty where id = it.variant_id;
  else update products set stock = stock + it.qty where id = it.product_id and not has_variants; end if;
  if not found then return false; end if;
  update order_items set returned_by = 'item' where id = p_item;
  return true;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

revoke execute on function public.save_product_variants(text, jsonb), public.return_order_item(bigint), public.variant_label(jsonb, jsonb),
  public.product_variants_sync(), public.variant_stock_changed(), public.decrement_product_stock(), public.order_status_stock() from public, anon, authenticated;
grant execute on function public.save_product_variants(text, jsonb), public.return_order_item(bigint) to authenticated;

-- إتمام الطلب: نفس دالة part26 حرفيًا، مع دعم الخيارات
create or replace function public.place_order(
  p_id text, p_country text, p_payment text, p_customer_name text, p_customer_phone text, p_items jsonb
) returns bigint as $$
declare
  item jsonb;
  prod record;
  var product_variants%rowtype;
  gram record;
  v_qty int;
  v_price numeric;
  v_rate numeric;
  v_invoice_number bigint;
  v_trader boolean;
  v_wholesale boolean := false;
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  if coalesce(p_id, '') !~ '^[A-Za-z0-9-]{3,60}$'
     or length(trim(coalesce(p_country, ''))) not between 1 and 40
     or length(coalesce(p_payment, '')) > 40
     or length(trim(coalesce(p_customer_name, ''))) not between 1 and 120
     or length(trim(coalesce(p_customer_phone, ''))) not between 1 and 40
     or coalesce(jsonb_typeof(p_items), '') <> 'array' then
    raise exception 'invalid_order';
  end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception 'invalid_order'; end if;

  -- طلبان متزامنان من نفس الحساب ينتظر أحدهما الآخر، فلا يمكن تجاوز الحد بإرسالهما معًا
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 25));
  if exists (select 1 from orders where customer_id = auth.uid() and created_at > now() - interval '30 seconds')
     or (select count(*) from orders where customer_id = auth.uid() and created_at > now() - interval '1 day') >= 20
     or not public_rate_ok('order', 20, interval '1 hour') then
    raise exception 'rate_limited: please wait a moment before placing another order';
  end if;

  select * into gram from metal_gram_prices where id = 1;
  v_trader := exists (select 1 from wholesale_customers where customer_id = auth.uid());

  insert into orders (id, country, payment, customer_name, customer_phone, customer_id)
  values (p_id, p_country, p_payment, p_customer_name, p_customer_phone, auth.uid())
  returning invoice_number into v_invoice_number;

  for item in select * from jsonb_array_elements(p_items) loop
    v_qty := (item->>'qty')::int;
    if v_qty is null or v_qty <= 0 then
      raise exception 'invalid quantity for item %', item->>'id';
    end if;
    if length(item->>'size') > 60 or length(item->>'size_note') > 500 then raise exception 'invalid_order'; end if;

    -- قفل صف الصنف (for update) لمنع بيع نفس القطعة الأخيرة لزبونين بنفس اللحظة (overselling)
    select * into prod from products where id = (item->>'id') for update;
    -- الصنف المخفي لا يُباع، ما عدا التصميم الخاص (قسم custom) الذي يُنشأ مخفيًا أصلًا
    if not found or (prod.hidden and prod.cat is distinct from 'custom') then
      raise exception 'product % not found', item->>'id';
    end if;

    -- منتج متعدد الخيارات: الاسم/الخيار إلزامي، ومخزونه وسعره هو وحده المعتمد
    var := null;
    if prod.has_variants then
      if coalesce(item->>'variant_id', '') = '' then raise exception 'variant_required for product %', prod.id; end if;
      select * into var from product_variants where id = (item->>'variant_id') and product_id = prod.id for update;
      if not found or not var.active then raise exception 'variant % not found', item->>'variant_id'; end if;
      if var.stock < v_qty then raise exception 'insufficient stock for variant %', var.id; end if;
    elsif coalesce(item->>'variant_id', '') <> '' then
      raise exception 'variant % not found', item->>'variant_id';
    elsif prod.stock < v_qty then
      raise exception 'insufficient stock for product %', prod.id;
    end if;

    if var.price is not null then
      v_price := var.price;
    elsif prod.sale_method = 'weight' then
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
      v_price := coalesce(var.weight_grams, prod.weight_grams, 0) * coalesce(v_rate, 0);
      if v_price <= 0 then
        raise exception 'no valid gram rate configured for product %', prod.id;
      end if;
    else
      v_price := prod.price;
    end if;

    -- تاجر الجملة: سعر الجملة المحفوظ بالصنف، وفقط إن كان أقل من سعر المبيع
    -- خيار له سعر أو وزن تسعير خاص لا يأخذ سعر جملة الموديل، لأنه محسوب على قطعة أخرى
    if v_trader and var.price is null and not (prod.sale_method = 'weight' and var.weight_grams is not null) and prod.wholesale_price > 0 and prod.wholesale_price < v_price then
      v_price := prod.wholesale_price;
      v_wholesale := true;
    end if;

    -- ملاحظة: خصم المخزون يصير تلقائيًا عبر trigger موجود أصلًا (trg_decrement_stock على order_items) — من الخيار نفسه إن وُجد
    insert into order_items (order_id, product_id, qty, size, price, cost, rep, size_note, variant_id, variant_label, sku, variant_image)
    values (p_id, prod.id, v_qty, item->>'size', v_price, prod.cost, prod.rep, nullif(item->>'size_note', ''),
            var.id, case when var.id is not null then variant_label(prod.variant_options, var.values) end, var.sku, coalesce(var.thumbnails[1], var.images[1]));
  end loop;

  if v_wholesale then update orders set wholesale = true where id = p_id; end if;
  return v_invoice_number;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.place_order(text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.place_order(text, text, text, text, text, jsonb) to authenticated;

notify pgrst, 'reload schema';

-- تحقق: يجب أن تظهر أربع قيم true
select
  to_regclass('public.product_variants_public') is not null as table_ok,
  has_table_privilege('anon', 'public.product_variants_public', 'select') and not has_table_privilege('anon', 'public.product_variants', 'select') as public_ok,
  not has_table_privilege('authenticated', 'public.product_variants', 'update') and not has_table_privilege('authenticated', 'public.product_variants', 'insert') as write_ok,
  has_function_privilege('authenticated', 'public.save_product_variants(text,jsonb)', 'execute') and not has_function_privilege('anon', 'public.save_product_variants(text,jsonb)', 'execute') as save_ok;
