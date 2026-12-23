-- استوديو التصميم: صورة المعاينة، كل خيارات الزبون، السعر النهائي، ومراحل الطلب
-- آمن للتشغيل أكثر من مرة، ولا يحذف أي طلب موجود. شغّله قبل نشر النسخة الجديدة من الموقع.

alter table public.design_requests
  add column if not exists spec jsonb not null default '{}'::jsonb,
  add column if not exists preview text,
  add column if not exists quote_price numeric(14, 2),
  add column if not exists quote_currency text,
  add column if not exists quote_note text,
  add column if not exists quoted_at timestamptz,
  add column if not exists admin_note text;

alter table public.design_requests drop constraint if exists design_requests_status_check;
alter table public.design_requests add constraint design_requests_status_check
  check (status in ('new', 'review', 'quoted', 'approved', 'making', 'ready', 'delivered', 'done', 'cancelled'));
alter table public.design_requests drop constraint if exists design_requests_quote_check;
alter table public.design_requests add constraint design_requests_quote_check
  check ((quote_price is null or quote_price > 0)
     and (quote_currency is null or quote_currency in ('USD', 'EUR', 'XAF', 'XOF'))
     and length(coalesce(quote_note, '')) <= 1000 and length(coalesce(admin_note, '')) <= 2000);

-- المشرف يعدّل الحالة والسعر والملاحظات فقط، ولا يستطيع تغيير ما كتبه الزبون
grant update (status, quote_price, quote_currency, quote_note, quoted_at, admin_note) on public.design_requests to authenticated;

create or replace function public.submit_design_request(p jsonb) returns bigint as $$
declare
  v_id bigint;
  v_phone text := regexp_replace(coalesce(p->>'phone', ''), '[^0-9+]', '', 'g');
  v_image text := nullif(p->>'image', '');
  v_preview text := nullif(p->>'preview', '');
  v_spec jsonb := coalesce(p->'spec', '{}'::jsonb);
begin
  if length(trim(coalesce(p->>'name', ''))) not between 1 and 120
     or length(v_phone) not between 7 and 20
     or length(trim(coalesce(p->>'text', ''))) not between 1 and 60
     or coalesce(p->>'piece', '') !~ '^[a-z0-9-]{1,40}$'
     or coalesce(p->>'metal', '') not in ('gold', 'silver')
     or coalesce(p->>'purity', '') not in ('18', '21', '22', '24', '925', '999')
     or length(coalesce(p->>'notes', '')) > 1000
     or jsonb_typeof(v_spec) <> 'object' or length(v_spec::text) > 3000 then
    raise exception 'invalid_request';
  end if;
  if (v_image is not null and (length(v_image) > 900000 or v_image !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'))
     or (v_preview is not null and (length(v_preview) > 600000 or v_preview !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$')) then
    raise exception 'invalid_image';
  end if;
  -- حماية من الإغراق: 3 طلبات بالساعة لنفس الرقم، و100 يوميًا للموقع كله
  if (select count(*) from design_requests where customer_phone = v_phone and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from design_requests where created_at > now() - interval '1 day') >= 100 then
    raise exception 'rate_limited';
  end if;
  insert into design_requests (customer_id, customer_name, customer_phone, country, piece, engraving, metal, purity, font, notes, image, preview, spec, lang)
  values (auth.uid(), trim(p->>'name'), v_phone, left(p->>'country', 40), p->>'piece', trim(p->>'text'), p->>'metal', p->>'purity',
          left(p->>'font', 40), nullif(trim(coalesce(p->>'notes', '')), ''), v_image, v_preview, v_spec, left(p->>'lang', 5))
  returning id into v_id;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
revoke execute on function public.submit_design_request(jsonb) from public;
grant execute on function public.submit_design_request(jsonb) to anon, authenticated;

-- تحقق: يجب أن تظهر القيمتان true
select
  (select count(*) = 7 from information_schema.columns where table_schema = 'public' and table_name = 'design_requests'
     and column_name in ('spec', 'preview', 'quote_price', 'quote_currency', 'quote_note', 'quoted_at', 'admin_note')) as columns_ok,
  (select prosrc like '%v_preview%' from pg_proc where proname = 'submit_design_request' and pronamespace = 'public'::regnamespace) as function_ok;
