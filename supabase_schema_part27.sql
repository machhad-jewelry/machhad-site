-- قسم الزوار: بلد كل زيارة للمتجر. إضافة فقط: لا يحذف ولا يغيّر أي بيانات موجودة، وآمن لإعادة التشغيل.
--   • البلد يحدده الخادم من الشبكة (Cloudflare). إن لم يصل، يُستعمل ما يرسله الموقع
--   • لا يُحفظ عنوان IP ولا اسم الزائر: رقم عشوائي للمتصفح والبلد ونوع الجهاز والوقت فقط
--   • المتصفح لا يقرأ الجدول ولا يكتب فيه مباشرة. القراءة لمن يملك صلاحية التقارير
--   • يُحذف ما مضى عليه أكثر من سنة من هذا الجدول وحده

create table if not exists public.site_visit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visitor uuid not null,
  country text check (country ~ '^[A-Z]{2}$'),
  device text not null check (device in ('mobile', 'tablet', 'desktop'))
);
create index if not exists site_visit_log_at on public.site_visit_log (at desc);
create index if not exists site_visit_log_visitor on public.site_visit_log (visitor, at desc);
alter table public.site_visit_log enable row level security;
revoke all on public.site_visit_log from public, anon, authenticated;

-- زيارة واحدة لكل متصفح كل 30 دقيقة. محركات البحث والبرامج الآلية لا تُحتسب. ترجع رمز البلد
create or replace function public.log_visit(p_visitor uuid default null, p_country text default null) returns text as $$
declare
  v_ua text := coalesce(admin_req('user-agent'), '');
  v_country text := upper(coalesce(nullif(nullif(upper(admin_req('cf-ipcountry')), 'XX'), 'T1'), p_country));
  v_visitor uuid := coalesce(p_visitor, gen_random_uuid());
begin
  if v_country !~ '^[A-Z]{2}$' then v_country := null; end if;
  if v_ua = '' or replace(lower(v_ua), 'cubot', '') ~ 'bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|python|node' then return v_country; end if;
  if not public_rate_ok('visitlog', 60, interval '1 hour') then return v_country; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_visitor::text, 27));
  if exists (select 1 from site_visit_log where visitor = v_visitor and at > now() - interval '30 minutes') then return v_country; end if;
  if random() < 0.01 then delete from site_visit_log where at < now() - interval '1 year'; end if;
  insert into site_visit_log (visitor, country, device) values (v_visitor, v_country,
    case when v_ua ~* 'ipad|tablet' or (v_ua ~* 'android' and v_ua !~* 'mobile') then 'tablet' when v_ua ~* 'mobi|iphone|android' then 'mobile' else 'desktop' end);
  return v_country;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- p_days: 1 = اليوم بتوقيت بيروت. قائمة البلاد لا تتأثر بالفلتر كي يبقى الاختيار ممكنًا. '??' = بلد غير معروف
create or replace function public.admin_visitors(p_days int default 30, p_countries text[] default null) returns jsonb as $$
declare v_from timestamptz; v jsonb;
begin
  if not has_permission('reports') then raise exception 'forbidden' using errcode = '42501'; end if;
  v_from := (date_trunc('day', now() at time zone 'Asia/Beirut') - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 366) - 1)) at time zone 'Asia/Beirut';
  with base as (select at, visitor, coalesce(country, '??') as country, device, id from site_visit_log where at >= v_from),
  picked as (select * from base where coalesce(cardinality(p_countries), 0) = 0 or country = any (p_countries))
  select jsonb_build_object(
    'since', (select min(at) from site_visit_log),
    'visits', (select count(*) from picked),
    'visitors', (select count(distinct visitor) from picked),
    'countries', coalesce((select jsonb_agg(c order by c.visitors desc, c.visits desc, c.code) from
      (select country as code, count(*) as visits, count(distinct visitor) as visitors, max(at) as last from base group by country) c), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(r order by r.at desc, r.id desc) from
      (select p.id, p.at, p.country, p.device, exists (select 1 from site_visit_log o where o.visitor = p.visitor and o.at < p.at) as returning
       from picked p order by p.at desc, p.id desc limit 100) r), '[]'::jsonb)
  ) into v;
  return v;
end;
$$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke execute on function public.log_visit(uuid, text), public.admin_visitors(int, text[]) from public, anon, authenticated;
grant execute on function public.log_visit(uuid, text) to anon, authenticated;
grant execute on function public.admin_visitors(int, text[]) to authenticated;

notify pgrst, 'reload schema';

-- تحقق: يجب أن تظهر ثلاث قيم true
select
  not has_table_privilege('anon', 'public.site_visit_log', 'select') and not has_table_privilege('authenticated', 'public.site_visit_log', 'select') as private_ok,
  has_function_privilege('anon', 'public.log_visit(uuid,text)', 'execute') as record_ok,
  has_function_privilege('authenticated', 'public.admin_visitors(int,text[])', 'execute')
    and not has_function_privilege('anon', 'public.admin_visitors(int,text[])', 'execute') as admin_ok;
