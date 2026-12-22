-- إعدادات النافذة الترحيبية التسويقية (تُدار من لوحة الإدارة ← "النافذة التسويقية").
-- إضافة عمود واحد فقط، فارغ افتراضيًا — لا يعدّل ولا يحذف أي بيانات موجودة، وآمن لإعادة التشغيل.
-- الصلاحيات موروثة من site_settings: قراءة عامة، وكتابة لأصحاب صلاحية 'content' فقط.
alter table site_settings add column if not exists marketing_popup jsonb;

notify pgrst, 'reload schema';
