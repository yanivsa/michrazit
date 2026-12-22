import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  Scale,
  ShieldCheck,
  Sparkles,
  Building2,
  Highlighter,
  Accessibility,
  SlidersHorizontal,
} from 'lucide-react';

interface LandingPageProps {
  onEnterApp: () => void;
  onStartNewTender: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'האם "מכרזית" ממציאה טקסט משפטי באמצעות AI?',
    a: 'לא. המערכת פועלת במנגנון דטרמיניסטי טהור מבוסס-כללים: שאלון 7 שלבים מפעיל ומכבה סעיפים משפטיים קבועים ומציב משתנים מוקלדים. כך נמנעות לחלוטין "הזיות" או טעויות ניסוח בלתי צפויות.',
  },
  {
    q: 'על איזו תבנית מכרז מבוססת המערכת?',
    a: 'כדי למנוע "שעטנז משפטי" וסתירות בין מסמכים של רשויות שונות, תבנית-העל של מכרזית נבנתה בסגנון אחיד ועקבי אחד — המבוסס על המבנה המוניציפלי המוכח של מכרזי עיריית באר שבע — ועברה פרמטריזציה מלאה כך שכל רשות מקומית בישראל מקבלת מסמך נקי וממותג בשמה בלבד.',
  },
  {
    q: 'מהו הסימון בצהוב בקובץ ה-Word שמופק?',
    a: 'בטיוטת העבודה ליועץ המשפטי, כל סעיף או ערך שהשתנה דינמית בהתאם לתשובות באשף מסומן בהדגשה צהובה. כך היועמ"ש יכול לסקור במהירות רק את מה שהשתנה, ובסיום ניתן להוריד בלחיצה אחת עותק נקי לפרסום ללא הסימון.',
  },
  {
    q: 'האם קבצי ה-Word המופקים עומדים בכללי הנגישות?',
    a: 'כן. כל קובץ .docx מופק עם הגדרות RTL תקניות, תגית שפה עברית (he-IL), היררכיית כותרות אמיתית (Heading 1–3), שורות כותרת חוזרות בטבלאות, ניגודיות גבוהה וטקסט חלופי (Alt Text) ללוגו הרשות.',
  },
  {
    q: 'אילו בדיקות משפטיות אוטומטיות מבוצעות לפני ההורדה?',
    a: 'מנוע הבקרה המשפטית אוכף את עקרונות "עיצוב המכרז": חסימת ניסוחי זמן עמומים (הלכת אלישרא — המרת "3 שנים אחרונות" לשנה מפורשת), התרעה על שמות מותגים ללא "או שווה ערך", צ׳קליסט סעיף 2א לתנאי סף, חובת משקלות של 100% ואמות מידה מדידות (ללא "התרשמות כללית"), ואימות עקביות תאריכים ונספחים.',
  },
  {
    q: 'האם ניתן לערוך את המסמך לאחר ההפקה או לעדכן תשובות באשף?',
    a: 'בוודאי. כל מכרז נשמר אוטומטית עם היסטוריית גרסאות — אפשר לחזור לכל אחד מ-7 השלבים, לשנות תשובה ולהפיק מחדש בשניות, או לערוך ישירות את קובץ ה-Word העריך.',
  },
];

export function LandingPage({ onEnterApp, onStartNewTender }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-blue-900 to-sky-600 text-white shadow-md shadow-sky-900/15">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xl font-black tracking-tight text-slate-900">מכרזית</div>
              <div className="text-[11px] font-medium text-slate-500">
                מערכת דטרמיניסטית למכרזי רשויות מקומיות
              </div>
            </div>
          </div>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#how-it-works" className="transition hover:text-blue-700">
              איך זה עובד
            </a>
            <a href="#legal-guardrails" className="transition hover:text-blue-700">
              בקרה משפטית
            </a>
            <a href="#outputs" className="transition hover:text-blue-700">
              תוצרים ונגישות
            </a>
            <a href="#faq" className="transition hover:text-blue-700">
              שאלות נפוצות
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onEnterApp}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-800 cursor-pointer"
            >
              כניסה ללוח המכרזים
            </button>
            <button
              type="button"
              onClick={onStartNewTender}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white shadow-sm shadow-blue-700/20 transition hover:bg-blue-800 cursor-pointer"
            >
              יצירת מכרז חדש
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-900 via-[#0f2942] to-blue-950 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #38bdf8 0%, transparent 45%), radial-gradient(circle at 80% 75%, #2563eb 0%, transparent 45%)',
          }}
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-200">
              <ShieldCheck className="h-4 w-4 text-sky-300" />
              תבנית-על אחידה לרשויות מקומיות • מנגנון דטרמיניסטי ללא הזיות AI
            </div>

            <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              הפקת מכרז איכותי, ברור ונגיש לרשות המקומית —{' '}
              <span className="text-sky-300">בדקות במקום בשבועות</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              <strong>מכרזית</strong> הופכת את כתיבת חוברת המכרז, ההסכם והנספחים לתהליך מובנה,
              מפוקח ונטול טעויות: עונים על אשף 7 שלבים, עוברים בקרת איכות משפטית אוטומטית,
              ומורידים קובץ Word נגיש עם <strong>סימון צהוב ליועמ״ש</strong> ו<strong>תמצית מנהלים</strong>.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onStartNewTender}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-6 py-3.5 text-base font-extrabold text-slate-950 shadow-lg shadow-sky-500/25 transition hover:bg-sky-300 cursor-pointer"
              >
                התחל לבנות מכרז עכשיו
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={onEnterApp}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20 cursor-pointer"
              >
                כניסה למערכת ההדגמה
              </button>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 text-xs text-slate-300 sm:grid-cols-4">
              {[
                'אשף 7 שלבים + עוזר AI',
                'חבילת ZIP (5 קבצי Word)',
                '4 אשפים משלימים + Excel',
                'תבנית אחידה (10 מכרזי ב״ש)',
              ].map((badge) => (
                <div key={badge} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{badge}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive-looking Product Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-white p-5 text-slate-900 shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-800">
                    מכרז 14/2026
                  </span>
                  <span className="text-xs font-medium text-slate-500">תצוגת מנוע מכרזית</span>
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  מוכנות 100/100
                </span>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-5 space-y-1.5 border-l border-slate-100 pl-3 text-xs">
                  {[
                    { name: '1. כללי', done: true },
                    { name: '2. תנאי הסף', done: true },
                    { name: '3. אמות המידה', done: true },
                    { name: '4. הצעת המחיר', done: true },
                    { name: '5. ניהול המכרז', done: true },
                    { name: '6. החוזה ונספחיו', done: true },
                    { name: '7. סיום והורדה', active: true },
                  ].map((s) => (
                    <div
                      key={s.name}
                      className={`flex items-center justify-between rounded-lg px-2 py-1.5 font-medium ${
                        s.active
                          ? 'bg-blue-50 font-bold text-blue-800 ring-1 ring-blue-200'
                          : 'text-slate-600'
                      }`}
                    >
                      <span>{s.name}</span>
                      {s.done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                    </div>
                  ))}
                </div>

                <div className="col-span-7 flex flex-col justify-between space-y-3 text-xs">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 leading-relaxed">
                    <div className="mb-1.5 font-bold text-slate-800">סעיף 2.4 — ניסיון מקצועי</div>
                    <p className="text-slate-700">
                      המציע ביצע והשלים{' '}
                      <span className="highlight-yellow font-semibold">החל משנת 2023</span> לפחות{' '}
                      <span className="highlight-yellow font-semibold">2 פרויקטים</span> בתחום{' '}
                      <span className="highlight-yellow font-semibold">
                        שירותי אחזקה ותפעול ברשויות מקומיות
                      </span>
                      .
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-2.5 text-emerald-900">
                    <div className="flex items-center gap-1.5 font-bold">
                      <ShieldCheck className="h-4 w-4 text-emerald-700" />
                      עבר בקרת הלכת אלישרא + סעיף 2א
                    </div>
                    <div className="mt-0.5 text-[11px] text-emerald-800">
                      0 מותגים אסורים • משקלות 100% • נגישות Word מובנית
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onStartNewTender}
                    className="w-full rounded-xl bg-slate-900 py-2.5 text-center text-xs font-bold text-white transition hover:bg-blue-800 cursor-pointer"
                  >
                    נסה את האשף המלא עכשיו ←
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-xs font-bold tracking-wide text-blue-700">תהליך עבודה סדור</span>
          <h2 className="mt-1.5 text-2xl font-black text-slate-900 sm:text-3xl">
            איך מכרזית עובדת? 3 צעדים ממפרט ראשוני לחוברת מכרז שלמה
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              icon: SlidersHorizontal,
              title: 'פרופיל רשות + אשף 7 שלבים',
              desc: 'מגדירים פעם אחת את פרטי הרשות והלוגו, ועונים על שאלון מובנה ומותנה (כללי, תנאי סף, אמות מידה, מחיר, ניהול המכרז וחוזה).',
            },
            {
              step: '02',
              icon: ShieldCheck,
              title: 'הרכבה דטרמיניסטית ובקרה משפטית',
              desc: 'המנוע מרכיב את הסעיפים הקבועים לפי תבנית-העל האחידה (מבנה ב"ש מנורמל) ומריץ 14 כללי בקרה אוטומטיים למניעת שגיאות משפטיות.',
            },
            {
              step: '03',
              icon: FileCheck2,
              title: 'הורדת חבילת Word נגישה ותמצית מנהלים',
              desc: 'מקבלים מיידית חוברת מכרז + חוזה + נספחים ב-Word נגיש עם סימון צהוב ליועמ״ש, עותק נקי לפרסום, ותמצית מנהלים לוועדה.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-200 hover:shadow-md"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-3xl font-black text-slate-200">{item.step}</span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Legal Guardrails Section */}
      <section id="legal-guardrails" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="text-xs font-bold text-blue-700">עקרונות "עיצוב המכרז" מובנים בקוד</span>
            <h2 className="mt-1.5 text-2xl font-black text-slate-900 sm:text-3xl">
              שומר סף משפטי שמתריע לפני שהטעות עולה ביוקר
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              במקום לגלות פגמים אחרי פרסום המכרז או בבית המשפט, מכרזית בודקת כל שדה בזמן אמת מול
              עקרונות דיני המכרזים בישראל:
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Sparkles,
                title: 'בהירות וחדות (הלכת אלישרא)',
                desc: 'מתריעה על ביטויים עמומים כמו "בשלוש השנים האחרונות" או "פרויקט דומה" ואוכפת שנות ניסיון מדויקות.',
              },
              {
                icon: Scale,
                title: 'מניעת דרישת מותגים',
                desc: 'מאתרת אוטומטית שמות יצרנים ומותגים במפרט הטכני ומוודאת הוספת "או שווה ערך" לשמירה על השוויון.',
              },
              {
                icon: ShieldCheck,
                title: 'בדיקת חוקיות תנאי סף (סעיף 2א)',
                desc: 'מוודאת שכל תנאי סף הוא בינארי, מלווה בצ׳קליסט 3 מבחני הסבירות ומתריעה על מחזור כספי לא מידתי.',
              },
              {
                icon: FileText,
                title: 'הפרדת מכרז–חוזה מלאה',
                desc: 'חלק א׳–ב׳ מסדירים את התחרות (תנאי סף, אמות מידה, טופס הצעה ותצהירים); חלק ג׳ מסדיר את החוזה ונספחיו.',
              },
              {
                icon: Highlighter,
                title: 'סימון צהוב חכם ליועמ״ש',
                desc: 'כל שדה משתנה וסעיף מותנה מסומן בצהוב בטיוטת ה-Word — חוסך שעות של הגהה וביקורת משפטית.',
              },
              {
                icon: Accessibility,
                title: 'נגישות Word מובנית ואפס זליגה',
                desc: 'היררכיית כותרות, RTL מלא, שפת he-IL וטבלאות נגישות לפי כללי הנציבות — ממותג בלעדית לשם הרשות שלך.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-5"
                >
                  <Icon className="h-5 w-5 text-blue-700" />
                  <h3 className="mt-3 text-base font-bold text-slate-900">{card.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Unified Standard Callout */}
      <section id="outputs" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-l from-blue-900 to-slate-900 p-8 text-white shadow-xl sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-sky-200">
                <Building2 className="h-4 w-4" />
                מיועד לכלל הרשויות המקומיות בישראל
              </div>
              <h2 className="mt-3 text-2xl font-black sm:text-3xl">
                סגנון אחיד אחד — אפס שעטנז משפטי
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-200 sm:text-base">
                התבנית המרכזית של מכרזית מבוססת על מבנה מוניציפלי מוכח ואחיד אחד (בהשראת חוברות
                המכרז הפומביות של עיריית באר שבע), ועברה פרמטריזציה מלאה. כל עירייה, מועצה מקומית,
                מועצה אזורית או תאגיד עירוני מזינים את פרטי הרשות פעם אחת ומפיקים חוברות שלמות,
                קוהרנטיות ונקיות.
              </p>
            </div>
            <div className="flex flex-col gap-3 lg:col-span-4">
              <button
                type="button"
                onClick={onStartNewTender}
                className="rounded-xl bg-sky-400 px-6 py-3.5 text-center text-base font-extrabold text-slate-950 transition hover:bg-sky-300 cursor-pointer"
              >
                הפקת מכרז ראשון עכשיו
              </button>
              <button
                type="button"
                onClick={onEnterApp}
                className="rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-white/20 cursor-pointer"
              >
                צפייה במכרזי הדגמה
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-4 pb-16 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-black text-slate-900 sm:text-3xl">
          שאלות נפוצות
        </h2>
        <div className="mt-8 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-right text-sm font-bold text-slate-900 hover:bg-slate-50 sm:text-base cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${
                      isOpen ? 'rotate-180 text-blue-700' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-bold text-slate-700">
            <Scale className="h-4 w-4 text-blue-700" />
            <span>מכרזית — פלטפורמת הפקת מכרזים לרשויות מקומיות</span>
          </div>
          <p className="max-w-xl text-center sm:text-left">
            הבהרה משפטית: המערכת מהווה כלי עזר טכנולוגי לבניית טיוטות מכרז תקניות ואינה מחליפה
            בדיקה ואישור סופי של היועץ המשפטי לרשות המקומית לפני פרסום המכרז.
          </p>
        </div>
      </footer>
    </div>
  );
}
