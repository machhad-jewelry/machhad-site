-- أصناف "على الطلب": تُصنع عند الطلب، فلا كمية لها ولا قيمة بالجردة. إضافة فقط، وآمن لإعادة التشغيل.
--   • made_to_order = true: الكمية ثابتة على 999 تضبطها القاعدة نفسها، فلا تنفد من البيع ولا تغيّرها شاشة قديمة. 999 ليست كمية حقيقية ولا تُعرض
--   • الجردة تستثني هذه الأصناف كليًا (الكمية والقيمة). الكلفة تبقى محفوظة لحساب ربح كل طلب
--   • لا يجتمع مع خيارات المنتج (has_variants): لكل خيار مخزونه الفعلي
alter table public.products add column if not exists made_to_order boolean not null default false;
alter table public.products drop constraint if exists products_made_to_order_simple;
alter table public.products add constraint products_made_to_order_simple check (not (made_to_order and has_variants));

create or replace function public.made_to_order_stock() returns trigger as $$
begin
  if new.made_to_order then new.stock := 999;
  elsif tg_op = 'UPDATE' and old.made_to_order and new.stock = 999 then new.stock := 0; -- عاد صنفًا عاديًا بلا كمية محددة
  end if;
  return new;
end;
$$ language plpgsql set search_path = public, pg_temp;
revoke execute on function public.made_to_order_stock() from public, anon, authenticated;
drop trigger if exists trg_made_to_order_stock on public.products;
create trigger trg_made_to_order_stock before insert or update on public.products for each row execute function public.made_to_order_stock();

create or replace view public.products_public as
  select id, cat, color, name_ar, name_en, name_fr, mat_ar, mat_en, mat_fr,
         desc_ar, desc_en, desc_fr, price, original_price, stock, sizes, images,
         countries, barcode, views, sale_method, weight_grams, metal_type, gold_karat,
         silver_type, created_at, bead_count, bead_size, featured, thumbnails, has_variants, variant_options, made_to_order
  from products
  where hidden = false;

-- طلب صاحب المتجر: قلادة أسماء العائلة تُصنع على الطلب
update public.products set made_to_order = true where id = 'custom-1798058186559';

notify pgrst, 'reload schema';
