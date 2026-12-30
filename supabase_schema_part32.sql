-- صنف "على الطلب" متعدد الخيارات (سلاسل بأكثر من طول ووزن). إضافة فقط، وآمن لإعادة التشغيل.
--   • كل خيار داخل صنف على الطلب كميته ثابتة على 999 مثل الصنف نفسه (part31): لا ينفد ولا يدخل بالجردة. 999 ليست كمية حقيقية ولا تُعرض
--   • إيقاف "على الطلب" يعيد كمية الخيارات إلى صفر ليُدخل المشرف الكمية الحقيقية
alter table public.products drop constraint if exists products_made_to_order_simple;

create or replace function public.made_to_order_variant_stock() returns trigger as $$
begin
  if exists (select 1 from products where id = new.product_id and made_to_order) then new.stock := 999; end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
drop trigger if exists trg_made_to_order_variant_stock on public.product_variants;
create trigger trg_made_to_order_variant_stock before insert or update on public.product_variants for each row execute function public.made_to_order_variant_stock();

create or replace function public.made_to_order_switched() returns trigger as $$
begin
  update product_variants set stock = case when new.made_to_order then 999 else 0 end where product_id = new.id;
  return null;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;
drop trigger if exists trg_made_to_order_switched on public.products;
create trigger trg_made_to_order_switched after update of made_to_order on public.products for each row
  when (old.made_to_order is distinct from new.made_to_order and new.has_variants) execute function public.made_to_order_switched();

-- كما في part30، والصنف على الطلب يبقى 999 لا مجموع خياراته
create or replace function public.product_variants_sync() returns trigger as $$
begin
  if new.has_variants then
    new.stock := case when new.made_to_order then case when exists (select 1 from product_variants where product_id = new.id and active) then 999 else 0 end
      else coalesce((select sum(stock) from product_variants where product_id = new.id and active), 0) end;
  end if;
  if new.barcode is not null and (tg_op = 'INSERT' or new.barcode is distinct from old.barcode)
     and exists (select 1 from product_variants where upper(new.barcode) in (sku, upper(barcode))) then
    raise exception 'barcode_taken: %', new.barcode using errcode = '23505';
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

revoke execute on function public.made_to_order_variant_stock(), public.made_to_order_switched(), public.product_variants_sync() from public, anon, authenticated;
