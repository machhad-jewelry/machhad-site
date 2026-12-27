-- البيع بالجملة. إضافة فقط: لا يحذف ولا يغيّر أي صنف أو سعر أو طلب أو حساب. آمن لإعادة التشغيل.
--   • سعر الجملة محفوظ بجدول products (لا يقرؤه إلا المشرفون) ولا يُضاف أبدًا إلى products_public
--   • قائمة التجار بجدول مستقل لا يصله المتصفح: الزبون يستطيع تعديل صفه في customers، فلا يصلح مكانًا لهذه الصلاحية
--   • التاجر يأخذ الأسعار من wholesale_catalog()، وغيره تعود له فارغة. والمدير وحده يحوّل الحسابات
--   • سعر الطلب يُحسب هنا على الخادم، ولا يُؤخذ من المتصفح

alter table public.products add column if not exists wholesale_price numeric;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_wholesale_positive') then
    alter table public.products add constraint products_wholesale_positive check (wholesale_price is null or wholesale_price > 0);
  end if;
end $$;
alter table public.orders add column if not exists wholesale boolean not null default false;

create table if not exists public.wholesale_customers (
  customer_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.wholesale_customers enable row level security;
revoke all on public.wholesale_customers from public, anon, authenticated;

-- أسعار الجملة للمتصل نفسه إن كان تاجرًا
create or replace function public.wholesale_catalog() returns jsonb as $$
  select case when exists (select 1 from wholesale_customers where customer_id = auth.uid())
    then jsonb_build_object('member', true, 'prices', coalesce(
      (select jsonb_object_agg(id, wholesale_price) from products where wholesale_price > 0 and not coalesce(hidden, false)), '{}'::jsonb))
    else jsonb_build_object('member', false, 'prices', '{}'::jsonb) end;
$$ language sql stable security definer set search_path = public, pg_temp;

-- للوحة الإدارة: بريد الدخول الفعلي (وليس ما كتبه الزبون بملفه) وهل الحساب تاجر جملة
create or replace function public.admin_customer_accounts() returns table (id uuid, login_email text, wholesale boolean) as $$
  select c.id, u.email::text, exists (select 1 from wholesale_customers w where w.customer_id = c.id)
  from customers c join auth.users u on u.id = c.id
  where has_permission('customers');
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function public.admin_set_wholesale(p_user uuid, p_on boolean) returns boolean as $$
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from customers where id = p_user) then raise exception 'customer not found'; end if;
  if p_on is true then
    insert into wholesale_customers (customer_id) values (p_user) on conflict do nothing;
  else
    delete from wholesale_customers where customer_id = p_user;
  end if;
  perform admin_log(case when p_on is true then 'wholesale_on' else 'wholesale_off' end, (select email from auth.users where id = p_user), p_user, null, false);
  return p_on is true;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

revoke execute on function public.wholesale_catalog(), public.admin_customer_accounts(), public.admin_set_wholesale(uuid, boolean) from public, anon;
grant execute on function public.wholesale_catalog(), public.admin_customer_accounts(), public.admin_set_wholesale(uuid, boolean) to authenticated;

-- إتمام الطلب: نفس دالة part25 حرفيًا، مع سعر الجملة للتاجر فقط
create or replace function public.place_order(
  p_id text, p_country text, p_payment text, p_customer_name text, p_customer_phone text, p_items jsonb
) returns bigint as $$
declare
  item jsonb;
  prod record;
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

    -- تاجر الجملة: سعر الجملة المحفوظ بالصنف، وفقط إن كان أقل من سعر المبيع
    if v_trader and prod.wholesale_price > 0 and prod.wholesale_price < v_price then
      v_price := prod.wholesale_price;
      v_wholesale := true;
    end if;

    -- ملاحظة: خصم المخزون يصير تلقائيًا عبر trigger موجود أصلًا (trg_decrement_stock على order_items)
    insert into order_items (order_id, product_id, qty, size, price, cost, rep, size_note)
    values (p_id, prod.id, v_qty, item->>'size', v_price, prod.cost, prod.rep, nullif(item->>'size_note', ''));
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
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'wholesale_price') as price_ok,
  not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name in ('products_public', 'products_public_lean') and column_name = 'wholesale_price') as hidden_ok,
  not has_table_privilege('authenticated', 'public.wholesale_customers', 'select') and not has_table_privilege('anon', 'public.products', 'select') as private_ok,
  has_function_privilege('authenticated', 'public.admin_set_wholesale(uuid,boolean)', 'execute')
    and not has_function_privilege('anon', 'public.wholesale_catalog()', 'execute') as access_ok;
