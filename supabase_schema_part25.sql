-- سد ثغرات إساءة الاستخدام. آمن لإعادة التشغيل، ولا يحذف أو يعدّل أي منتج أو طلب أو زبون أو حساب.
-- شغّله قبل نشر الوظيفتين send-invoice و generate-custom-design.
--   • حد لكل شبكة على ما يستطيع الزائر كتابته (طلبات التصميم، الطلبات، عدّادات المشاهدة والزيارات)
--   • إيميل الفاتورة يُرسل مرة واحدة لكل طلب
--   • التحقق من بيانات الطلب على الخادم، ومنع شراء صنف مخفي بمعرفة رقمه
--   • موظف المبيعات يغيّر حالة الطلب فقط، لا المبلغ أو اسم الزبون أو صاحب الطلب

-- 1) عدّاد عام: يحفظ بصمة الشبكة لا عنوانها، ولا يصله المتصفح
create table if not exists public.public_rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 1
);
create index if not exists public_rate_limits_start on public.public_rate_limits (window_start);
alter table public.public_rate_limits enable row level security;
revoke all on public.public_rate_limits from public, anon, authenticated;

create or replace function public.public_rate_ok(p_bucket text, p_max int, p_window interval) returns boolean as $$
declare v_ip text := admin_client_ip(); v_hits int;
begin
  if v_ip = 'unknown' then return true; end if; -- الحدود العامة الأخرى تبقى فعّالة
  if random() < 0.02 then delete from public_rate_limits where window_start < now() - interval '2 days'; end if;
  insert into public_rate_limits as r (key) values (p_bucket || ':' || md5(v_ip || current_date::text || p_bucket))
  on conflict (key) do update set
    hits = case when r.window_start < now() - p_window then 1 else least(r.hits, 1000000) + 1 end,
    window_start = case when r.window_start < now() - p_window then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.public_rate_ok(text, int, interval) from public, anon, authenticated;

-- 2) عدّادات الزوار: ما زاد عن الحد يُتجاهل بصمت
create or replace function public.increment_product_view(p_id text) returns void as $$
begin
  if public_rate_ok('view', 200, interval '1 hour') then
    update products set views = views + 1 where id = p_id and hidden = false;
  end if;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function public.track_product_view(p_product_id text, p_session_id text default null) returns void as $$
declare v_cat text;
begin
  select cat into v_cat from products where id = p_product_id and hidden = false;
  if v_cat is null or length(p_session_id) > 64 or not public_rate_ok('track', 200, interval '1 hour') then return; end if;
  insert into product_view_events (customer_id, session_id, product_id, category_id)
  values (auth.uid(), p_session_id, p_product_id, v_cat);
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function public.increment_site_visit() returns void as $$
begin
  if public_rate_ok('visit', 30, interval '1 day') then
    update site_visits set count = count + 1 where id = 1;
  end if;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- 3) طلبات التصميم: كان الحد على رقم الهاتف فقط (يكتبه المرسل)، فكان جهاز واحد يوقف النموذج عن الجميع أو يملأ القاعدة بالصور
create or replace function public.design_request_guard() returns trigger as $$
begin
  if not public_rate_ok('design', 10, interval '1 hour') or not public_rate_ok('design-day', 20, interval '1 day') then
    raise exception 'rate_limited';
  end if;
  -- المساحة محدودة: بعد 250MB يُقبل الطلب بكل خياراته لكن بلا صور
  if pg_total_relation_size('public.design_requests') > 250 * 1024 * 1024 then
    new.image := null; new.preview := null; new.refs := '[]'::jsonb;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.design_request_guard() from public, anon, authenticated;
drop trigger if exists design_request_guard on public.design_requests;
create trigger design_request_guard before insert on public.design_requests for each row execute function public.design_request_guard();

-- 4) إتمام الطلب: نفس الحساب السابق للسعر والمخزون تمامًا، مع التحقق من المدخلات أولًا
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

    -- ملاحظة: خصم المخزون يصير تلقائيًا عبر trigger موجود أصلًا (trg_decrement_stock على order_items)
    insert into order_items (order_id, product_id, qty, size, price, cost, rep, size_note)
    values (p_id, prod.id, v_qty, item->>'size', v_price, prod.cost, prod.rep, nullif(item->>'size_note', ''));
  end loop;

  return v_invoice_number;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.place_order(text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.place_order(text, text, text, text, text, jsonb) to authenticated;

-- 5) إيميل الفاتورة مرة واحدة لكل طلب (الوظيفة تحجزه هنا قبل الإرسال)
alter table public.orders add column if not exists invoice_sent_at timestamptz;

-- 6) الصلاحيات على مستوى الأعمدة: كانت سياسة الصفوف تسمح لموظف المبيعات بتعديل أي عمود بالطلب
revoke insert, update, delete on public.orders, public.order_items from authenticated;
grant update (status) on public.orders to authenticated;
revoke update on public.reviews from authenticated;

-- 7) حدود لما يكتبه الزبون في حسابه وتقييمه. not valid = تُطبَّق على الجديد ولا تفحص الموجود أو تمسه
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'customers_limits') then
    alter table public.customers add constraint customers_limits
      check (length(name) <= 120 and length(email) <= 254 and length(phone) <= 40) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'customers_avatar_limit')
     and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'customers' and column_name = 'avatar_url') then
    alter table public.customers add constraint customers_avatar_limit
      check (avatar_url is null or avatar_url = '' or (length(avatar_url) <= 1000000 and avatar_url ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reviews_limits') then
    alter table public.reviews add constraint reviews_limits check (length(customer_name) <= 120 and length(comment) <= 2000) not valid;
  end if;
end $$;

notify pgrst, 'reload schema';

-- تحقق: يجب أن تظهر خمس قيم true
select
  has_function_privilege('authenticated', 'public.place_order(text,text,text,text,text,jsonb)', 'execute')
    and not has_function_privilege('anon', 'public.place_order(text,text,text,text,text,jsonb)', 'execute') as order_ok,
  not has_function_privilege('anon', 'public.public_rate_ok(text,int,interval)', 'execute') as limiter_ok,
  exists (select 1 from pg_trigger where tgname = 'design_request_guard') as design_ok,
  has_column_privilege('authenticated', 'public.orders', 'status', 'update')
    and not has_column_privilege('authenticated', 'public.orders', 'customer_id', 'update') as staff_ok,
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'invoice_sent_at') as invoice_ok;
