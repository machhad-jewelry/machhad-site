-- حماية لوحة الإدارة على مستوى الخادم. آمن لإعادة التشغيل، ولا يحذف أي منتج أو طلب أو زبون أو حساب،
-- ولا يغيّر أي كلمة مرور. الجلسات المفتوحة حاليًا للمدير والموظفين تبقى تعمل (legacy) ويمكن إلغاؤها من اللوحة.
--   • الصلاحية مربوطة بمعرّف الحساب (uid) بدل البريد
--   • جلسة الإدارة لا تُقبل إلا إذا سُجّلت عبر admin_login_begin (حد محاولات + سجل)، وما زالت قائمة، ولم تنتهِ مدتها
--   • من فعّل التحقق الثنائي لا تعمل صلاحياته قبل إدخال الرمز (aal2)
--   • العروض العامة للقراءة فقط، والبيانات الإدارية غير متاحة للزوار

-- 1) الجداول (لا يصلها المتصفح مباشرة إطلاقًا — فقط عبر الدوال أدناه)
create table if not exists public.admin_security_settings (
  id int primary key check (id = 1),
  owner_id uuid not null,
  require_mfa boolean not null default false,
  max_session_hours int not null default 24 check (max_session_hours between 1 and 720)
);
create table if not exists public.admin_sessions (
  session_id uuid primary key,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  ip text, ua text,
  legacy boolean not null default false
);
create table if not exists public.admin_login_tickets (user_id uuid primary key, expires_at timestamptz not null);
create table if not exists public.admin_recovery_codes (
  id bigint generated always as identity primary key,
  user_id uuid not null, code_hash text not null, used_at timestamptz
);
create table if not exists public.admin_security_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null, email text, user_id uuid, ip text, ua text, detail text,
  alert boolean not null default false,
  alerted_at timestamptz
);
create index if not exists admin_security_events_at on public.admin_security_events (at desc);
create index if not exists admin_security_events_ip on public.admin_security_events (ip, at desc);

do $$ declare t text; begin
  foreach t in array array['admin_security_settings','admin_sessions','admin_login_tickets','admin_recovery_codes','admin_security_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;
grant select, update on public.admin_security_events to service_role;

-- أول تشغيل فقط: المدير هو نفس الحساب المحدد في الدالة is_admin() القديمة، وتبقى جلسات الإدارة المفتوحة تعمل.
-- إن لم يُعثر على الحساب يتوقف الملف كله دون أي تغيير
do $$ declare v_owner uuid; begin
  if not exists (select 1 from public.admin_security_settings) then
    select u.id into v_owner from auth.users u
      where lower(u.email) = lower(substring(pg_get_functiondef('public.is_admin()'::regprocedure) from '''([^'' ]+@[^'' ]+)'''));
    if v_owner is null then raise exception 'owner account not found - nothing was changed'; end if;
    insert into public.admin_security_settings (id, owner_id) values (1, v_owner);
    insert into public.admin_sessions (session_id, user_id, created_at, ip, ua, legacy)
      select s.id, s.user_id, s.created_at, host(s.ip), left(s.user_agent, 300), true
      from auth.sessions s where s.user_id = v_owner or s.user_id in (select id from public.admin_users)
      on conflict do nothing;
  end if;
end $$;

-- 2) من المتصل؟
create or replace function public.admin_is_staff() returns boolean as $$
  select auth.uid() is not null and (
    exists (select 1 from admin_security_settings where owner_id = auth.uid())
    or exists (select 1 from admin_users where id = auth.uid()));
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function public.admin_session_live() returns boolean as $$
  select exists (
    select 1 from admin_sessions a
    join auth.sessions s on s.id = a.session_id and s.user_id = a.user_id
    cross join admin_security_settings g
    where a.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and a.user_id = auth.uid()
      and (s.not_after is null or s.not_after > now())
      and (a.legacy or a.created_at > now() - make_interval(hours => g.max_session_hours)));
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function public.admin_mfa_ok() returns boolean as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' or not (
    (select require_mfa from admin_security_settings where id = 1)
    or exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'));
$$ language sql stable security definer set search_path = public, pg_temp;

-- الدوال الثلاث التي تعتمد عليها كل سياسات قاعدة البيانات والوظائف
create or replace function public.is_admin() returns boolean as $$
  select exists (select 1 from admin_security_settings where owner_id = auth.uid())
    and admin_session_live() and admin_mfa_ok();
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function public.has_permission(perm text) returns boolean as $$
  select admin_is_staff() and admin_session_live() and admin_mfa_ok() and (
    exists (select 1 from admin_security_settings where owner_id = auth.uid())
    or exists (select 1 from admin_users where id = auth.uid() and perm = any (permissions)));
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function public.is_any_admin() returns boolean as $$
  select admin_is_staff() and admin_session_live() and admin_mfa_ok();
$$ language sql stable security definer set search_path = public, pg_temp;

-- 3) السجل
create or replace function public.admin_req(h text) returns text as $$
  select nullif(nullif(current_setting('request.headers', true), '')::json ->> h, '');
$$ language sql stable set search_path = public, pg_temp;

create or replace function public.admin_client_ip() returns text as $$
  select left(coalesce(admin_req('cf-connecting-ip'), nullif(trim(split_part(admin_req('x-forwarded-for'), ',', 1)), ''), 'unknown'), 60);
$$ language sql stable set search_path = public, pg_temp;

create or replace function public.admin_log(p_kind text, p_account text, p_user uuid, p_detail text, p_alert boolean) returns void as $$
  insert into admin_security_events (kind, email, user_id, ip, ua, detail, alert)
  values (p_kind, left(p_account, 160), p_user, admin_client_ip(), left(admin_req('user-agent'), 300), left(p_detail, 300), p_alert);
$$ language sql security definer set search_path = public, pg_temp;

-- 4) الدخول: يتحقق من كلمة المرور على الخادم، ويحدّ المحاولات، ولا يفرّق في الرد بين بريد خاطئ وحساب زبون
create or replace function public.admin_login_begin(p_email text, p_password text) returns jsonb as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_ip text := admin_client_ip();
  v_uid uuid; v_hash text; v_staff boolean; v_pass boolean; v_pair int; v_ip_all int; v_oldest timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('admin_login:' || v_ip));
  delete from admin_security_events where at < now() - interval '180 days';
  delete from admin_login_tickets where expires_at < now();
  delete from admin_sessions a where not exists (select 1 from auth.sessions s where s.id = a.session_id);

  select count(*) filter (where email = v_email), count(*), min(at) into v_pair, v_ip_all, v_oldest
  from admin_security_events where ip = v_ip and kind = 'login_failed' and at > now() - interval '15 minutes';
  if v_pair >= 5 or v_ip_all >= 20 then
    if not exists (select 1 from admin_security_events where ip = v_ip and kind = 'login_blocked' and at > now() - interval '15 minutes') then
      perform admin_log('login_blocked', v_email, null, null, true);
    end if;
    return jsonb_build_object('ok', false, 'reason', 'locked', 'minutes', greatest(1, ceil(extract(epoch from v_oldest + interval '15 minutes' - now()) / 60)));
  end if;

  select u.id, u.encrypted_password into v_uid, v_hash from auth.users u
    where lower(u.email) = v_email and u.deleted_at is null and (u.banned_until is null or u.banned_until < now()) limit 1;
  v_staff := v_uid is not null and (exists (select 1 from admin_security_settings where owner_id = v_uid) or exists (select 1 from admin_users where id = v_uid));
  -- نفس كلفة الحساب للبريد غير الموجود، حتى لا يكشف زمن الرد وجوده
  if coalesce(v_hash, '') = '' then v_uid := null; v_hash := '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'; end if;
  v_pass := length(coalesce(p_password, '')) between 1 and 200 and extensions.crypt(p_password, v_hash) = v_hash;

  if v_staff and v_uid is not null and v_pass then
    insert into admin_login_tickets values (v_uid, now() + interval '2 minutes')
      on conflict (user_id) do update set expires_at = excluded.expires_at;
    return jsonb_build_object('ok', true);
  end if;
  perform admin_log('login_failed', v_email, null, case when v_pass and v_uid is not null then 'not_staff' end, false);
  if (select count(*) from admin_security_events where email = v_email and kind = 'login_failed' and at > now() - interval '1 hour') >= 20
     and not exists (select 1 from admin_security_events where email = v_email and kind = 'many_failures' and at > now() - interval '1 hour') then
    perform admin_log('many_failures', v_email, null, null, true);
  end if;
  return jsonb_build_object('ok', false, 'reason', 'invalid', 'left', greatest(0, 4 - v_pair));
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- تسجّل الجلسة الجديدة كجلسة إدارة، فقط إذا سبقها نجاح admin_login_begin قبل أقل من دقيقتين
create or replace function public.admin_session_activate() returns boolean as $$
declare v_sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if v_sid is null or not admin_is_staff() then return false; end if;
  delete from admin_login_tickets where user_id = auth.uid() and expires_at > now();
  if not found then return false; end if;
  insert into admin_sessions (session_id, user_id, ip, ua) values (v_sid, auth.uid(), admin_client_ip(), left(admin_req('user-agent'), 300))
    on conflict (session_id) do nothing;
  perform admin_log('login_ok', auth.jwt() ->> 'email', auth.uid(), null, false);
  return true;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function public.admin_me() returns jsonb as $$
  select case
    when not admin_is_staff() then jsonb_build_object('state', 'denied')
    when not admin_session_live() then jsonb_build_object('state', 'expired')
    else jsonb_build_object(
      'state', case when admin_mfa_ok() then 'ok' when f.n > 0 then 'mfa' else 'enroll' end,
      'owner', g.owner_id = auth.uid(), 'enrolled', f.n > 0, 'require_mfa', g.require_mfa, 'hours', g.max_session_hours)
      || case when admin_mfa_ok() then jsonb_build_object(
        'permissions', coalesce((select to_jsonb(permissions) from admin_users where id = auth.uid()), '[]'::jsonb),
        'codes_left', (select count(*) from admin_recovery_codes where user_id = auth.uid() and used_at is null)) else '{}'::jsonb end
    end
  from admin_security_settings g,
    lateral (select count(*) as n from auth.mfa_factors where user_id = auth.uid() and status = 'verified') f
  where g.id = 1;
$$ language sql stable security definer set search_path = public, pg_temp;

-- 5) التحقق الثنائي: تسجيل النتيجة، ورموز الاسترداد (تُحفظ مشفّرة وتُستخدم مرة واحدة)
create or replace function public.admin_mfa_report(ok boolean) returns boolean as $$
declare v_sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if not admin_is_staff() or not admin_session_live() then return false; end if;
  if ok then
    if coalesce(auth.jwt() ->> 'aal', '') = 'aal2' then perform admin_log('mfa_ok', auth.jwt() ->> 'email', auth.uid(), null, false); end if;
    return true;
  end if;
  perform admin_log('mfa_failed', auth.jwt() ->> 'email', auth.uid(), null, false);
  if (select count(*) from admin_security_events where user_id = auth.uid() and kind = 'mfa_failed' and at > now() - interval '15 minutes') >= 5 then
    perform admin_log('mfa_blocked', auth.jwt() ->> 'email', auth.uid(), null, true);
    delete from admin_sessions where session_id = v_sid;
    delete from auth.sessions where id = v_sid and user_id = auth.uid();
    return false;
  end if;
  return true;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function public.admin_recovery_new() returns text[] as $$
declare v text[] := '{}'; c text;
begin
  if not is_any_admin() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from admin_recovery_codes where user_id = auth.uid();
  for i in 1..8 loop
    c := encode(extensions.gen_random_bytes(6), 'hex');
    insert into admin_recovery_codes (user_id, code_hash) values (auth.uid(), extensions.crypt(c, extensions.gen_salt('bf', 6)));
    v := v || (substr(c, 1, 4) || '-' || substr(c, 5, 4) || '-' || substr(c, 9, 4));
  end loop;
  perform admin_log('recovery_new', auth.jwt() ->> 'email', auth.uid(), null, false);
  return v;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- لمن ضاع هاتفه: بعد كلمة المرور يستخدم رمز استرداد، فيُلغى التطبيق القديم ويربط تطبيقًا جديدًا
create or replace function public.admin_recovery_use(code text) returns text as $$
declare v_code text := lower(regexp_replace(coalesce(code, ''), '[^0-9a-fA-F]', '', 'g')); v_id bigint; v_sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if not admin_is_staff() or not admin_session_live() then return 'denied'; end if;
  perform pg_advisory_xact_lock(hashtext('admin_recovery:' || auth.uid()));
  if (select count(*) from admin_security_events where user_id = auth.uid() and kind = 'recovery_failed' and at > now() - interval '1 hour') >= 5 then return 'locked'; end if;
  select id into v_id from admin_recovery_codes where user_id = auth.uid() and used_at is null and extensions.crypt(v_code, code_hash) = code_hash limit 1;
  if v_id is null then
    perform admin_log('recovery_failed', auth.jwt() ->> 'email', auth.uid(), null, true);
    return 'invalid';
  end if;
  update admin_recovery_codes set used_at = now() where id = v_id;
  delete from auth.mfa_factors where user_id = auth.uid();
  delete from auth.sessions where user_id = auth.uid() and id <> v_sid;
  perform admin_log('recovery_used', auth.jwt() ->> 'email', auth.uid(), null, true);
  return 'ok';
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function public.admin_set_require_mfa(p_on boolean) returns boolean as $$
begin
  if not is_admin() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'forbidden' using errcode = '42501'; end if;
  update admin_security_settings set require_mfa = coalesce(p_on, false) where id = 1;
  perform admin_log(case when p_on then 'mfa_required' else 'mfa_optional' end, auth.jwt() ->> 'email', auth.uid(), null, true);
  return coalesce(p_on, false);
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- المدير يعيد ضبط التحقق الثنائي لموظف ضاع هاتفه (لا يعمل على حساب المدير نفسه)
create or replace function public.admin_staff_mfa_reset(p_user uuid) returns boolean as $$
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() or not exists (select 1 from admin_users where id = p_user) then return false; end if;
  delete from auth.mfa_factors where user_id = p_user;
  delete from admin_recovery_codes where user_id = p_user;
  delete from auth.sessions where user_id = p_user;
  perform admin_log('mfa_reset', (select email from admin_users where id = p_user), p_user, null, true);
  return true;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- بعد أن تغيّر الوظيفة manage-admin كلمة مرور موظف: يخرج من كل أجهزته ويُسجَّل التغيير. التحقق الثنائي يبقى كما هو
create or replace function public.admin_staff_password_changed(p_user uuid) returns boolean as $$
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() or not exists (select 1 from admin_users where id = p_user) then return false; end if;
  delete from admin_sessions where user_id = p_user;
  delete from admin_login_tickets where user_id = p_user;
  delete from auth.sessions where user_id = p_user;
  perform admin_log('password_changed', (select email from admin_users where id = p_user), p_user, null, true);
  return true;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- 6) الجلسات: كلٌّ يرى جلساته، والمدير يرى الجميع. الإلغاء فوري لأن كل طلب يتحقق من بقاء الجلسة
create or replace function public.admin_sessions_list() returns table (session_id uuid, email text, created_at timestamptz, seen_at timestamptz, ip text, ua text, mfa boolean, current boolean) as $$
  select a.session_id, u.email::text, a.created_at, coalesce(s.refreshed_at at time zone 'utc', s.updated_at, a.created_at), a.ip, a.ua,
    coalesce(s.aal::text = 'aal2', false), a.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
  from admin_sessions a join auth.sessions s on s.id = a.session_id join auth.users u on u.id = a.user_id cross join admin_security_settings g
  where is_any_admin() and (a.user_id = auth.uid() or is_admin())
    and (a.legacy or a.created_at > now() - make_interval(hours => g.max_session_hours))
  order by 8 desc, 4 desc;
$$ language sql stable security definer set search_path = public, pg_temp;

-- بدون معرّف: يلغي كل الجلسات الأخرى الظاهرة للمتصل ما عدا الحالية
create or replace function public.admin_session_revoke(p_id uuid default null) returns int as $$
declare v_sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid; v_ids uuid[];
begin
  if not is_any_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select array_agg(a.session_id) into v_ids from admin_sessions a
    where (a.user_id = auth.uid() or is_admin()) and (a.session_id = p_id or (p_id is null and a.session_id <> v_sid));
  if v_ids is null then return 0; end if;
  delete from admin_sessions where session_id = any (v_ids);
  delete from auth.sessions where id = any (v_ids);
  perform admin_log('session_revoked', auth.jwt() ->> 'email', auth.uid(), cardinality(v_ids)::text, false);
  return cardinality(v_ids);
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function public.admin_events_list(p_limit int default 100) returns table (at timestamptz, kind text, email text, ip text, ua text, detail text, alert boolean) as $$
  select e.at, e.kind, e.email, e.ip, e.ua, e.detail, e.alert from admin_security_events e
  where is_admin() order by e.id desc limit least(greatest(coalesce(p_limit, 100), 1), 300);
$$ language sql stable security definer set search_path = public, pg_temp;

-- 7) من يستطيع استدعاء ماذا
revoke execute on function public.admin_is_staff(), public.admin_session_live(), public.admin_mfa_ok(), public.admin_client_ip(), public.admin_req(text),
  public.admin_log(text, text, uuid, text, boolean), public.admin_login_begin(text, text), public.admin_session_activate(), public.admin_me(),
  public.admin_mfa_report(boolean), public.admin_recovery_new(), public.admin_recovery_use(text), public.admin_set_require_mfa(boolean),
  public.admin_staff_mfa_reset(uuid), public.admin_staff_password_changed(uuid), public.admin_sessions_list(), public.admin_session_revoke(uuid), public.admin_events_list(int)
  from public, anon, authenticated;
grant execute on function public.admin_login_begin(text, text) to anon, authenticated;
grant execute on function public.admin_session_activate(), public.admin_me(), public.admin_mfa_report(boolean), public.admin_recovery_new(),
  public.admin_recovery_use(text), public.admin_set_require_mfa(boolean), public.admin_staff_mfa_reset(uuid), public.admin_staff_password_changed(uuid), public.admin_sessions_list(),
  public.admin_session_revoke(uuid), public.admin_events_list(int) to authenticated;

-- 8) إغلاق ما كان مفتوحًا أكثر من اللازم
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke insert, update, delete on public.products_public, public.products_public_lean, public.reviews_public, public.order_items_customer from authenticated;
revoke select on public.admin_users, public.invoice_recipients, public.products, public.order_items, public.product_view_events, public.reps from anon;
alter default privileges in schema public revoke insert, update, delete, truncate, references, trigger on tables from anon, authenticated;

drop policy if exists "admin_users_self_or_super_read" on public.admin_users;
create policy "admin_users_self_or_super_read" on public.admin_users for select to authenticated using (is_admin());
-- أسماء المندوبين كانت مقروءة لأي زائر
drop policy if exists "reps_public_read" on public.reps;
create policy "reps_public_read" on public.reps for select to authenticated using (is_any_admin());
-- الصور نفسها تبقى مفتوحة بروابطها (الـ bucket عام)؛ الممنوع هو سرد قائمة كل الملفات
drop policy if exists "product_images_public_read" on storage.objects;
create policy "product_images_public_read" on storage.objects for select to authenticated using (bucket_id = 'product-images' and is_any_admin());

-- 9) تنبيه المدير بالبريد: كل حدث مشبوه يوقظ الوظيفة admin-alert، وهي ترسل ما لم يُرسل. فشلها لا يؤثر على الدخول
do $$ begin
  create extension if not exists pg_net;
exception when others then raise notice 'pg_net unavailable: alerts stay in the panel only';
end $$;
create or replace function public.admin_alert_wake() returns trigger as $$
begin
  begin
    perform net.http_post(url := 'https://ymmghsdypavcxfesagdp.supabase.co/functions/v1/admin-alert', body := '{}'::jsonb);
  exception when others then null;
  end;
  return null;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.admin_alert_wake() from public, anon, authenticated;
drop trigger if exists admin_alert_wake on public.admin_security_events;
create trigger admin_alert_wake after insert on public.admin_security_events for each row when (new.alert) execute function public.admin_alert_wake();

notify pgrst, 'reload schema';

select (select count(*) = 1 from public.admin_security_settings) as owner_ok,
  (select count(*) from public.admin_sessions) as sessions_kept,
  (select count(*) = 0 from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon' and privilege_type <> 'SELECT') as public_read_only,
  exists (select 1 from pg_extension where extname = 'pg_net') as alerts_ready;
