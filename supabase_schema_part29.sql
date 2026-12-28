-- علامة "صور الصنف معدّلة بالذكاء الاصطناعي". إضافة فقط: لا يحذف ولا يغيّر أي بيانات موجودة.
--   • للإدارة فقط: لا تُضاف إلى products_public
--   • التعليم الأولي يحدث مرة واحدة عند إنشاء العمود، فإعادة التشغيل لا تعلّم أصنافًا جديدة بالخطأ
--   • أصناف الكونغو معدّلة. كل ما هو موجود في أبيدجان (ولو مع الكونغو) صوره أصلية
--   • أي صنف يُضاف لاحقًا يبدأ "غير معدّل"

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'ai_edited') then
    alter table public.products add column ai_edited boolean not null default false;
    update public.products set ai_edited = true
      where 'congo' = any (countries) and not ('abidjan' = any (countries));
  end if;
end $$;

notify pgrst, 'reload schema';

-- تحقق: عدد الأصناف حسب البلدان والعلامة
select countries, ai_edited, count(*) from public.products group by 1, 2 order by 3 desc;
