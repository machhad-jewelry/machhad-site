// نصوص صفحة «قصة مشهد». ملف بيانات فقط: تستخدمه الواجهة و api/page.js (عنوان ووصف محركات البحث)
const t = (ar, en, fr) => ({ ar, en, fr });
export const STORY_PATH = "/our-story";

export const FOUNDER = t("الحاج محمود فاخوري", "Hajj Mahmoud Fakhoury", "Hajj Mahmoud Fakhoury");

export const ST = {
  nav: t("قصة مشهد", "Our Story", "Notre histoire"),
  seoTitle: t("قصة مشهد: أكثر من 40 عاماً من الخبرة في الأحجار الكريمة", "Our Story: more than 40 years in gemstones", "Notre histoire : plus de 40 ans dans les pierres précieuses"),
  seoDesc: t(
    "تعرّف على قصة مشهد للمجوهرات ومؤسسها الحاج محمود فاخوري: أكثر من أربعين عاماً في عالم الأحجار الكريمة، من صور جنوب لبنان إلى مجوهرات الذهب والفضة.",
    "The story of Machhad Jewelry and its founder, Hajj Mahmoud Fakhoury: more than forty years in gemstones, from Tyre in South Lebanon to gold and silver jewelry.",
    "L'histoire de Machhad Joaillerie et de son fondateur, Hajj Mahmoud Fakhoury : plus de quarante ans dans les pierres précieuses, de Tyr, au Liban-Sud, aux bijoux en or et en argent."
  ),
  title: t("مشهد… إرثٌ من الأصالة برؤية معاصرة", "Machhad… a heritage of authenticity, a contemporary vision", "Machhad… un héritage d'authenticité, une vision contemporaine"),
  opening: t(
    "بدأت حكايتنا منذ أكثر من أربعين عاماً، مع الحاج محمود فاخوري، الذي كرّس مسيرته المهنية لعالم الأحجار الكريمة، وأسّس مؤسسة الإمام الباقر في مدينة صور، جنوب لبنان.",
    "Our story began more than forty years ago with Hajj Mahmoud Fakhoury, who devoted his career to the world of gemstones and founded the Imam Al-Baqir Establishment in the city of Tyre, South Lebanon.",
    "Notre histoire a commencé il y a plus de quarante ans avec Hajj Mahmoud Fakhoury, qui a consacré sa carrière au monde des pierres précieuses et fondé l'établissement Imam Al-Baqir dans la ville de Tyr, au Liban-Sud."
  ),
  more: t("أكثر من", "More than", "Plus de"),
  years: t("عاماً من الخبرة", "years of expertise", "ans d'expérience"),
  legacy: t(
    "على امتداد أكثر من أربعة عقود، تراكمت الخبرة والمعرفة في عالم الأحجار الكريمة، وترسّخ الشغف بالأصالة والتميّز والجمال والاهتمام بأدق التفاصيل.",
    "Over more than four decades, experience and knowledge of gemstones grew, and with them a lasting passion for authenticity, excellence, beauty and the finest details.",
    "Pendant plus de quatre décennies, l'expérience et la connaissance des pierres précieuses se sont enrichies, et avec elles la passion de l'authenticité, de l'excellence, de la beauté et du moindre détail."
  ),
  body: [
    t(
      "ومن هذا الإرث العريق، أسّس الحاج محمود فاخوري علامة «مشهد»، برؤية تجمع بين خبرة الماضي وإمكانات المستقبل، لتتخصص في بيع المجوهرات الذهبية والفضية، وتواكب تطور التجارة الإلكترونية وعالم التسوق الرقمي.",
      "From this deep-rooted heritage, Hajj Mahmoud Fakhoury founded Machhad, with a vision that joins the experience of the past to the possibilities of the future: a house specialized in gold and silver jewelry, in step with e-commerce and digital shopping.",
      "De cet héritage profond, Hajj Mahmoud Fakhoury a fait naître Machhad, avec une vision qui unit l'expérience du passé aux possibilités de l'avenir : une maison spécialisée dans les bijoux en or et en argent, en phase avec le commerce en ligne et l'univers numérique."
    ),
    t(
      "تسعى مشهد إلى تقديم تجربة تسوّق عصرية ومميزة، تتيح للعملاء اكتشاف المجوهرات واقتناء القطع التي تعبّر عن ذوقهم، مع إمكانية تصميم مجوهراتهم الخاصة من الذهب أو الفضة.",
      "Machhad aims to offer a modern, distinctive way to shop, where customers discover jewelry, choose the pieces that express their taste, and can design their own in gold or silver.",
      "Machhad souhaite offrir une expérience d'achat moderne et singulière, où chacun découvre des bijoux, choisit les pièces qui expriment son goût et peut concevoir les siennes, en or ou en argent."
    ),
    t(
      "مشهد ليست مجرد متجر إلكتروني للمجوهرات، بل امتداد لمسيرة عائلية بدأت منذ أكثر من أربعين عاماً، وتستمر اليوم بهوية متجددة ورؤية معاصرة وشغف لا يتغير.",
      "Machhad is more than an online jewelry store. It continues a family journey that began over forty years ago and goes on today with a renewed identity, a contemporary vision and an unchanging passion.",
      "Machhad est bien plus qu'une bijouterie en ligne. C'est la continuité d'un parcours familial commencé il y a plus de quarante ans, qui se poursuit aujourd'hui avec une identité renouvelée, une vision contemporaine et une passion intacte."
    ),
  ],
  signature: t("مشهد… إرثٌ من الخبرة، وفخامةٌ تحمل بصمتك.", "Machhad… a heritage of expertise, a luxury that bears your mark.", "Machhad… un héritage d'expérience, un luxe qui porte votre empreinte."),

  founderRole: t("المؤسس وصاحب المسيرة", "The founder, and the journey behind the name", "Le fondateur, à l'origine du parcours"),
  founderLine: t("أكثر من أربعة عقود من الخبرة في عالم الأحجار الكريمة.", "More than four decades of expertise in the world of gemstones.", "Plus de quatre décennies d'expérience dans le monde des pierres précieuses."),
  founderBio: [
    t(
      "الحاج محمود فاخوري هو مؤسس مؤسسة الإمام الباقر في مدينة صور، جنوب لبنان، ومؤسس علامة مشهد للمجوهرات.",
      "Hajj Mahmoud Fakhoury is the founder of the Imam Al-Baqir Establishment in Tyre, South Lebanon, and of the Machhad Jewelry brand.",
      "Hajj Mahmoud Fakhoury est le fondateur de l'établissement Imam Al-Baqir à Tyr, au Liban-Sud, et de la marque Machhad Joaillerie."
    ),
    t(
      "بدأ مسيرته المهنية في عالم الأحجار الكريمة منذ أكثر من أربعين عاماً، وجعل من الخبرة والمعرفة والشغف بالجمال والأصالة أساساً لمسيرته.",
      "He began his career in gemstones more than forty years ago and built it on experience, knowledge and a passion for beauty and authenticity.",
      "Il a commencé sa carrière dans les pierres précieuses il y a plus de quarante ans et l'a bâtie sur l'expérience, le savoir et la passion de la beauté et de l'authenticité."
    ),
    t(
      "ومن خلال هذه الخبرة الطويلة، أسّس مشهد لتكون امتداداً معاصراً لهذا الإرث، ولتنقل خبرة الأجيال إلى عالم المجوهرات الذهبية والفضية والتجارة الإلكترونية.",
      "From that long experience he founded Machhad as a contemporary extension of this heritage, carrying the expertise of generations into gold and silver jewelry and e-commerce.",
      "Fort de cette longue expérience, il a fondé Machhad comme le prolongement contemporain de cet héritage, pour transmettre le savoir-faire des générations à l'univers des bijoux en or et en argent et du commerce en ligne."
    ),
  ],
  photoSoon: t("صورة المؤسس قريباً", "Founder's portrait coming soon", "Portrait du fondateur à venir"),

  journey: t("مسيرة مشهد", "The Machhad journey", "Le parcours de Machhad"),
  steps: [
    [t("البداية", "The beginning", "Les débuts"), t("دخول الحاج محمود فاخوري عالم الأحجار الكريمة منذ أكثر من أربعين عاماً.", "Hajj Mahmoud Fakhoury enters the world of gemstones, more than forty years ago.", "Hajj Mahmoud Fakhoury entre dans le monde des pierres précieuses, il y a plus de quarante ans.")],
    [t("الجذور", "The roots", "Les racines"), t("تأسيس مؤسسة الإمام الباقر في مدينة صور، جنوب لبنان.", "The Imam Al-Baqir Establishment is founded in Tyre, South Lebanon.", "Fondation de l'établissement Imam Al-Baqir à Tyr, au Liban-Sud.")],
    [t("الإرث", "The heritage", "L'héritage"), t("أكثر من أربعة عقود من الخبرة والمعرفة في الأحجار الكريمة.", "More than four decades of experience and knowledge in gemstones.", "Plus de quatre décennies d'expérience et de connaissance des pierres précieuses.")],
    [t("التطور", "The evolution", "L'évolution"), t("تأسيس علامة مشهد المتخصصة في المجوهرات الذهبية والفضية.", "Machhad is founded, specialized in gold and silver jewelry.", "Naissance de Machhad, spécialisée dans les bijoux en or et en argent.")],
    [t("المستقبل", "The future", "L'avenir"), t("الانتقال إلى عالم التجارة الإلكترونية والتصاميم الشخصية وتجارب التسوق الرقمية.", "A move into e-commerce, personal designs and digital shopping experiences.", "Place au commerce en ligne, aux créations personnalisées et aux expériences d'achat numériques.")],
  ],

  closing: t("مشهد… أكثر من أربعين عاماً من الخبرة، برؤية تتجدد مع الزمن.", "Machhad… more than forty years of expertise, with a vision renewed over time.", "Machhad… plus de quarante ans d'expérience, et une vision qui se renouvelle avec le temps."),
  shop: t("تسوّق المجموعة", "Shop the collection", "Découvrir la collection"),
  teaser: t(
    "بدأت حكايتنا مع الحاج محمود فاخوري في مدينة صور، جنوب لبنان. مشهد امتداد لمسيرة عائلية في عالم الأحجار الكريمة، بهوية متجددة وشغف لا يتغير.",
    "Our story began with Hajj Mahmoud Fakhoury in Tyre, South Lebanon. Machhad continues a family journey in gemstones, with a renewed identity and an unchanging passion.",
    "Notre histoire a commencé avec Hajj Mahmoud Fakhoury à Tyr, au Liban-Sud. Machhad prolonge un parcours familial dans les pierres précieuses, avec une identité renouvelée et une passion intacte."
  ),
  discover: t("اكتشف قصتنا", "Discover our story", "Découvrir notre histoire"),
};
