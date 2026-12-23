-- استوديو التصميم الموسّع: عدة صور مرجعية، ميزانية، وإرسال التصميم المعدّل للزبون برابط خاص ليوافق عليه
-- آمن للتشغيل أكثر من مرة، ولا يحذف أي طلب موجود. شغّله قبل نشر النسخة الجديدة من الموقع.

alter table public.design_requests
  add column if not exists refs jsonb not null default '[]'::jsonb,
  add column if not exists budget text,
  add column if not exists revised_spec jsonb,
  add column if not exists revised_preview text,
  add column if not exists review_token uuid,
  add column if not exists customer_reply text,
  add column if not exists replied_at timestamptz;
create unique index if not exists design_requests_review_token on public.design_requests (review_token) where review_token is not null;

alter table public.design_requests drop constraint if exists design_requests_revised_check;
alter table public.design_requests add constraint design_requests_revised_check
  check ((revised_preview is null or (length(revised_preview) <= 600000 and revised_preview ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'))
     and (revised_spec is null or length(revised_spec::text) <= 9000));

grant update (status, quote_price, quote_currency, quote_note, quoted_at, admin_note, revised_spec, revised_preview, review_token) on public.design_requests to authenticated;

create or replace function public.submit_design_request(p jsonb) returns bigint as $$
declare
  v_id bigint;
  v_phone text := regexp_replace(coalesce(p->>'phone', ''), '[^0-9+]', '', 'g');
  v_image text := nullif(p->>'image', '');
  v_preview text := nullif(p->>'preview', '');
  v_spec jsonb := coalesce(p->'spec', '{}'::jsonb);
  v_refs jsonb := coalesce(p->'refs', '[]'::jsonb);
begin
  if length(trim(coalesce(p->>'name', ''))) not between 1 and 120
     or length(v_phone) not between 7 and 20
     or length(trim(coalesce(p->>'text', ''))) not between 1 and 200
     or coalesce(p->>'piece', '') !~ '^[a-z0-9-]{1,40}$'
     or coalesce(p->>'metal', '') not in ('gold', 'silver')
     or coalesce(p->>'purity', '') not in ('18', '21', '22', '24', '925', '999')
     or length(coalesce(p->>'notes', '')) > 1000
     or length(coalesce(p->>'budget', '')) > 60
     or jsonb_typeof(v_spec) <> 'object' or length(v_spec::text) > 9000
     or jsonb_typeof(v_refs) <> 'array' then
    raise exception 'invalid_request';
  end if;
  if jsonb_array_length(v_refs) > 3
     or (v_image is not null and (length(v_image) > 900000 or v_image !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'))
     or (v_preview is not null and (length(v_preview) > 600000 or v_preview !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'))
     or exists (select 1 from jsonb_array_elements(v_refs) e
                where jsonb_typeof(e) <> 'string' or length(e #>> '{}') > 450000 or (e #>> '{}') !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') then
    raise exception 'invalid_image';
  end if;
  if (select count(*) from design_requests where customer_phone = v_phone and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from design_requests where created_at > now() - interval '1 day') >= 100 then
    raise exception 'rate_limited';
  end if;
  insert into design_requests (customer_id, customer_name, customer_phone, country, piece, engraving, metal, purity, font, notes, image, preview, spec, refs, budget, lang)
  values (auth.uid(), trim(p->>'name'), v_phone, left(p->>'country', 40), p->>'piece', trim(p->>'text'), p->>'metal', p->>'purity',
          left(p->>'font', 40), nullif(trim(coalesce(p->>'notes', '')), ''), v_image, v_preview, v_spec, v_refs, nullif(trim(coalesce(p->>'budget', '')), ''), left(p->>'lang', 5))
  returning id into v_id;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.submit_design_request(jsonb) from public;
grant execute on function public.submit_design_request(jsonb) to anon, authenticated;

-- صفحة الموافقة: من يملك الرابط السري يرى تصميمه وسعره فقط، دون هاتفه أو ملاحظات الإدارة
create or replace function public.get_design_review(t uuid) returns jsonb as $$
  select jsonb_build_object('id', id, 'text', coalesce(revised_spec->>'text', engraving), 'preview', coalesce(revised_preview, preview),
    'spec', jsonb_build_object('lines', coalesce(revised_spec, spec)->'lines'), 'price', quote_price, 'currency', quote_currency, 'note', quote_note, 'status', status)
  from design_requests where review_token = t;
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function public.reply_design_review(t uuid, ok boolean, note text default null) returns text as $$
declare v_status text;
begin
  update design_requests set status = case when ok then 'approved' else 'review' end,
    customer_reply = case when ok then nullif(left(trim(coalesce(note, '')), 1000), '') else coalesce(nullif(left(trim(note), 1000), ''), '-') end, replied_at = now()
  where review_token = t and status = 'quoted' and ok is not null returning status into v_status;
  if v_status is null then raise exception 'not_open'; end if;
  return v_status;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.get_design_review(uuid), public.reply_design_review(uuid, boolean, text) from public;
grant execute on function public.get_design_review(uuid), public.reply_design_review(uuid, boolean, text) to anon, authenticated;

-- تحقّق: يجب أن تظهر القيمتان true
select
  (select count(*) = 7 from information_schema.columns where table_schema = 'public' and table_name = 'design_requests'
     and column_name in ('refs', 'budget', 'revised_spec', 'revised_preview', 'review_token', 'customer_reply', 'replied_at')) as columns_ok,
  (select count(*) = 3 from pg_proc where pronamespace = 'public'::regnamespace
     and (proname in ('get_design_review', 'reply_design_review') or (proname = 'submit_design_request' and prosrc like '%v_refs%'))) as functions_ok;
