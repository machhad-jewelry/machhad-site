-- لايكات الأصناف وعدد زوار كل صنف. إضافة فقط: لا يحذف ولا يغيّر أي بيانات موجودة، وآمن لإعادة التشغيل.
--   • لايك واحد لكل متصفح على كل صنف، ويمكن التراجع عنه
--   • عدد الزوار من سجل المشاهدات الموجود (product_view_events): كل متصفح يُعدّ مرة واحدة مهما كرّر الزيارة
--   • المتصفح لا يقرأ الجدول ولا يكتب فيه مباشرة، ولا يرى إلا الأعداد

create table if not exists public.product_likes (
  product_id text not null references public.products(id) on delete cascade,
  visitor uuid not null,
  at timestamptz not null default now(),
  primary key (product_id, visitor)
);
alter table public.product_likes enable row level security;
revoke all on public.product_likes from public, anon, authenticated;

-- ترجع عدد لايكات الصنف بعد التغيير، أو null إن لم يُقبل الطلب
create or replace function public.set_product_like(p_product_id text, p_visitor uuid, p_on boolean) returns int as $$
begin
  if p_visitor is null or p_on is null or not exists (select 1 from products where id = p_product_id and hidden = false) then return null; end if;
  if not public_rate_ok('like', 120, interval '1 hour') then return null; end if;
  if p_on then
    insert into product_likes (product_id, visitor) values (p_product_id, p_visitor) on conflict do nothing;
  else
    delete from product_likes where product_id = p_product_id and visitor = p_visitor;
  end if;
  return (select count(*) from product_likes where product_id = p_product_id);
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- أعداد كل صنف. الأصناف المخفية لا تظهر إلا للإدارة
create or replace function public.product_stats() returns table (product_id text, likes int, visitors int) as $$
  select p.id,
    (select count(*) from product_likes l where l.product_id = p.id)::int,
    (select count(distinct coalesce(e.session_id, e.customer_id::text)) from product_view_events e where e.product_id = p.id)::int
  from products p
  where p.hidden = false or has_permission('manage');
$$ language sql stable security definer set search_path = public, pg_temp;

-- كما كانت في part25، مع استبعاد محركات البحث والبرامج الآلية من العدد
create or replace function public.track_product_view(p_product_id text, p_session_id text default null) returns void as $$
declare v_cat text;
begin
  if replace(lower(coalesce(admin_req('user-agent'), '')), 'cubot', '') ~ 'bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|python|node' then return; end if;
  select cat into v_cat from products where id = p_product_id and hidden = false;
  if v_cat is null or length(p_session_id) > 64 or not public_rate_ok('track', 200, interval '1 hour') then return; end if;
  insert into product_view_events (customer_id, session_id, product_id, category_id)
  values (auth.uid(), p_session_id, p_product_id, v_cat);
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

revoke execute on function public.set_product_like(text, uuid, boolean), public.product_stats() from public;
grant execute on function public.set_product_like(text, uuid, boolean), public.product_stats() to anon, authenticated;

notify pgrst, 'reload schema';

-- تحقق: يجب أن تظهر ثلاث قيم true
select
  not has_table_privilege('anon', 'public.product_likes', 'select') and not has_table_privilege('authenticated', 'public.product_likes', 'insert') as likes_private_ok,
  has_function_privilege('anon', 'public.set_product_like(text,uuid,boolean)', 'execute') as like_ok,
  has_function_privilege('anon', 'public.product_stats()', 'execute') as stats_ok;
