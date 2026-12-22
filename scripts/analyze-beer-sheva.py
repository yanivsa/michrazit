#!/usr/bin/env python3
"""
Collects ~10-12 real public tender booklets from Beer Sheva Municipality (beer-sheva.muni.il),
extracts their full text, and runs an empirical cross-tender structural & clause comparison
to distinguish static boilerplate vs. dynamic/conditional fields & clauses.
"""
import json
import os
import re
import ssl
import urllib.parse
import urllib.request
from collections import Counter
from pypdf import PdfReader

RAW_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "raw", "beer-sheva")
OUT_JSON = os.path.join(os.path.dirname(__file__), "..", "templates", "beer-sheva-master", "analysis.json")
OUT_MD = os.path.join(os.path.dirname(__file__), "..", "docs", "BEER_SHEVA_CORPUS_ANALYSIS.md")

os.makedirs(RAW_DIR, exist_ok=True)
os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)

CTX = ssl.create_default_context()
HEADERS = {"User-Agent": "Mozilla/5.0"}

SKIP_KEYWORDS = [
    "פרוטוקול", "הבהרות", "הבהרה", "תשריט", "תצר", "טבלת הקצאת",
    "חווד", "חוו\"ד", "מפה", "נספח תמחור", "כתב כמויות", "הארכת מועד", "הודעה על"
]


def fetch_bytes(url: str) -> bytes:
    parsed = urllib.parse.urlsplit(url)
    encoded_path = urllib.parse.quote(urllib.parse.unquote(parsed.path), safe="/:@!$&'()*+,;=-._~")
    safe_url = urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, encoded_path, parsed.query, parsed.fragment))
    req = urllib.request.Request(safe_url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25, context=CTX) as r:
        return r.read()


def collect_tender_pdfs(target_count: int = 10):
    tenders = []
    extras = []
    seen = set()

    def scan_page(url: str):
        try:
            html = fetch_bytes(url).decode("utf-8", "ignore")
        except Exception:
            return
        for href in re.findall(r'href=["\']([^"\']+\.pdf)["\']', html, re.I):
            full = urllib.parse.urljoin("https://www.beer-sheva.muni.il", href)
            decoded = urllib.parse.unquote(full)
            name = os.path.basename(decoded)
            if full in seen:
                continue
            seen.add(full)
            if "ספק יחיד" in name and len([e for e in extras if e["kind"] == "SINGLE_SUPPLIER"]) < 1:
                extras.append({"kind": "SINGLE_SUPPLIER", "name": name, "url": full})
                continue
            if "פרוטוקול" in name and "הבהר" in name and len([e for e in extras if e["kind"] == "CLARIFICATION"]) < 1:
                extras.append({"kind": "CLARIFICATION", "name": name, "url": full})
                continue
            if any(k in name for k in SKIP_KEYWORDS):
                continue
            if "מכרז" in name or "פנייה" in name or "קול קורא" in name or "הזמנה" in name:
                tenders.append({"kind": "TENDER", "name": name, "url": full})

    scan_page("https://www.beer-sheva.muni.il/City/FreeInfo/Rehesh/Pages/Bids.aspx")
    scan_page("https://www.beer-sheva.muni.il/City/FreeInfo/Rehesh/Pages/BisdWin.aspx")

    for item_id in range(911, 820, -1):
        if len(tenders) >= target_count:
            break
        scan_page(f"https://www.beer-sheva.muni.il/City/FreeInfo/Lists/List3/DispForm.aspx?ID={item_id}")

    return tenders[:target_count], extras


def extract_pdf_text(path: str):
    reader = PdfReader(path)
    pages_text = []
    for p in reader.pages:
        try:
            t = p.extract_text() or ""
        except Exception:
            t = ""
        pages_text.append(t)
    return len(reader.pages), "\n".join(pages_text)


def normalize_he(text: str) -> str:
    # Some Hebrew PDFs store logical or visual order; keep raw + reversed for matching
    return re.sub(r"\s+", " ", text)


def contains_any(text: str, terms) -> bool:
    rev = text[::-1]
    for t in terms:
        if t in text or t in rev:
            return True
    return False


STRUCTURAL_PROBES = [
    ("cover_invitation", "הזמנה להציע הצעות / שער מכרז", ["הזמנה להציע", "מכרז פומבי", "עיריית באר שבע"]),
    ("toc", "תוכן עניינים", ["תוכן עניינים", "תוכן העניינים"]),
    ("definitions", "פרק הגדרות ופרשנות", ["הגדרות", "פרשנות"]),
    ("thresholds", "תנאים מוקדמים להשתתפות (תנאי סף)", ["תנאי סף", "תנאים מוקדמים"]),
    ("single_entity_no_jv", "ישות משפטית אחת / איסור מיזם משותף", ["ישות משפטית", "מיזם משותף", "חברה בייסוד"]),
    ("public_bodies_law", "חוק עסקאות גופים ציבוריים", ["עסקאות גופים ציבוריים", "ניהול פנקסי חשבונות", "ניכוי מס במקור"]),
    ("disability_rep", "ייצוג הולם לאנשים עם מוגבלות (סעיף 2ב1)", ["אנשים עם מוגבלות", "2ב1", "שוויון זכויות"]),
    ("site_visit", "כנס מציעים / סיור קבלנים", ["כנס מציעים", "סיור קבלנים", "סיור מציעים"]),
    ("clarifications", "שאלות הבהרה ופרוטוקול הבהרות", ["שאלות הבהרה", "פרוטוקול הבהרות", "הבהרות"]),
    ("criteria_weights", "אמות מידה להכרעה / ניקוד איכות ומחיר", ["אמות מידה", "אמות המידה", "ציון איכות", "שקלול"]),
    ("bid_guarantee", "ערבות הצעה (ערבות מכרז בנקאית)", ["ערבות הצעה", "ערבות בנקאית", "ערבות מכרז"]),
    ("doc_fee_online", "תשלום / רכישת מסמכי מכרז (כולל מקוון)", ["רכישת מסמכי", "תשלום מקוון", "300 ש\"ח", "דמי השתתפות", "באתר העירייה"]),
    ("tender_box", "תיבת המכרזים (מחלקת התקשרויות וביטוח)", ["תיבת המכרזים", "חדר 129", "התקשרויות וביטוח"]),
    ("committee_powers", "סמכויות ועדת המכרזים (פיצול / ביטול / מו\"מ)", ["ועדת המכרזים", "אינה מתחייבת", "לפצל", "משא ומתן"]),
    ("bid_form", "טופס ההצעה / הצעת המחיר", ["טופס ההצעה", "הצעת המחיר", "כתב ההצעה"]),
    ("declarations", "תצהירים משפטיים בפני עו\"ד", ["תצהיר", "ניגוד עניינים", "אישור עורך דין", "עובדים זרים"]),
    ("contract", "חוזה / הסכם התקשרות מצורף", ["הסכם התקשרות", "חוזה", "הסכם זה נערך"]),
    ("technical_spec", "מפרט טכני / מפרט שירותים", ["מפרט טכני", "מפרט השירותים", "תכולת השירותים", "מפרט"]),
    ("insurance", "נספח ביטוחים / אישור קיום ביטוחים", ["אישור קיום ביטוחים", "נספח ביטוח", "ויתור על זכות התחלוף", "מבוטח נוסף"]),
    ("performance_guarantee", "ערבות ביצוע", ["ערבות ביצוע", "ערבות לביצוע"]),
    ("confidentiality_privacy", "סודיות / הגנת פרטיות / אבטחת מידע", ["סודיות", "הגנת הפרטיות", "אבטחת מידע"]),
    ("accessibility_contact", "פרטי נגישות / שעות קבלת קהל", ["נגישות", "קבלת קהל", "08-6463"]),
    ("jurisdiction", "סמכות שיפוט מקומית", ["סמכות השיפוט", "בתי המשפט המוסמכים"]),
]

DYNAMIC_PATTERNS = [
    ("tender_number", "מספר מכרז", r"\b\d{1,3}[/-]202\d\b"),
    ("nis_amounts", "סכומים כספיים בש\"ח (ערבות/מחזור/דמי מסמכים)", r"\d{1,3}(?:,\d{3})+\s*(?:ש\"ח|₪)|(?:ש\"ח|₪)\s*\d{1,3}(?:,\d{3})+"),
    ("dates", "תאריכים ולוחות זמנים", r"\b\d{1,2}[./]\d{1,2}[./]202\d\b"),
    ("percentages", "אחוזים (משקלות/ערבות ביצוע/הנחה)", r"\b\d{1,3}\s*%"),
    ("emails", "כתובות דוא\"ל מחלקה/נגישות", r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"),
    ("phones", "מספרי טלפון מחלקתיים", r"\b0[23489]-?\d{7}\b"),
    ("urls", "קישורים (אתר רשות / תשלום מקוון)", r"https?://[^\s<>\"']+"),
    ("years", "שנות ניסיון מפורשות", r"\b20(?:1\d|2[0-6])\b"),
]


def main():
    tenders, extras = collect_tender_pdfs(target_count=10)
    print(f"Selected {len(tenders)} main Beer Sheva tenders + {len(extras)} complementary docs.")

    results = []
    probe_counts = Counter()

    for idx, item in enumerate(tenders + extras, 1):
        safe_name = re.sub(r"[^\w\u0590-\u05ff.-]+", "_", item["name"])[:100]
        local_path = os.path.join(RAW_DIR, f"{idx:02d}_{safe_name}")
        if not os.path.exists(local_path):
            print(f"Downloading [{idx}] {item['name']}...")
            try:
                data = fetch_bytes(item["url"])
                with open(local_path, "wb") as f:
                    f.write(data)
            except Exception as e:
                print(f"  WARN download failed: {e}")
                continue

        try:
            page_count, raw_text = extract_pdf_text(local_path)
        except Exception as e:
            print(f"  WARN parse failed for {local_path}: {e}")
            continue

        norm = normalize_he(raw_text)
        matched_probes = []
        for key, label, terms in STRUCTURAL_PROBES:
            if contains_any(norm, terms):
                matched_probes.append(key)
                if item["kind"] == "TENDER":
                    probe_counts[key] += 1

        dyn_counts = {}
        dyn_samples = {}
        for dkey, dlabel, pat in DYNAMIC_PATTERNS:
            found = list(dict.fromkeys(re.findall(pat, norm)))
            dyn_counts[dkey] = len(found)
            dyn_samples[dkey] = found[:4]

        results.append({
            "index": idx,
            "kind": item["kind"],
            "name": item["name"],
            "url": item["url"],
            "fileSizeBytes": os.path.getsize(local_path),
            "pages": page_count,
            "charCount": len(norm),
            "matchedProbes": matched_probes,
            "dynamicCounts": dyn_counts,
            "dynamicSamples": dyn_samples,
        })

    tender_docs = [r for r in results if r["kind"] == "TENDER"]
    n_tenders = len(tender_docs)

    summary = {
        "corpusSource": "עיריית באר שבע (beer-sheva.muni.il)",
        "totalMainTendersAnalyzed": n_tenders,
        "totalComplementaryDocsAnalyzed": len(results) - n_tenders,
        "documents": results,
        "structuralMatrix": [
            {
                "key": key,
                "label": label,
                "presentIn": probe_counts[key],
                "total": n_tenders,
                "ratioPct": round((probe_counts[key] / max(n_tenders, 1)) * 100),
                "classification": (
                    "קבוע בתבנית-העל (Static Boilerplate)"
                    if probe_counts[key] / max(n_tenders, 1) >= 0.7
                    else "מודול מותנה (Conditional Clause)"
                    if probe_counts[key] / max(n_tenders, 1) >= 0.3
                    else "ספציפי לקטגוריה (Category-Specific)"
                ),
            }
            for key, label, _ in STRUCTURAL_PROBES
        ],
    }

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)

    # Write rich Hebrew markdown report
    lines = [
        "# ניתוח אמפירי של מאגר המכרזים הפתוח של עיריית באר שבע",
        "",
        f"נותחו **{n_tenders} חוברות מכרז פומביות מלאות** (ועוד {len(results) - n_tenders} מסמכים משלימים: ספק יחיד ופרוטוקול הבהרות) שהורדו ישירות מאתר עיריית באר שבע (`beer-sheva.muni.il/City/FreeInfo/Rehesh/`).",
        "",
        "## 1. רשימת המכרזים האמיתיים שנותחו בהשוואה",
        "",
        "| # | סוג | שם קובץ המכרז | עמודים | תווים | פרקים שזוהו |",
        "|---|---|---|---|---|---|",
    ]
    for r in results:
        kind_he = "חוברת מכרז" if r["kind"] == "TENDER" else ("ספק יחיד" if r["kind"] == "SINGLE_SUPPLIER" else "פרוטוקול הבהרות")
        lines.append(f"| {r['index']} | {kind_he} | {r['name']} | {r['pages']} | {r['charCount']:,} | {len(r['matchedProbes'])}/{len(STRUCTURAL_PROBES)} |")

    lines += [
        "",
        "## 2. השוואה צולבת: חלקים קבועים (Static Boilerplate) מול חלקים מותנים ודינמיים",
        "",
        "| רכיב מבני במכרז | שכיחות במכרזי ב\"ש | אחוז | סיווג במנוע מכרזית |",
        "|---|---|---|---|",
    ]
    for row in summary["structuralMatrix"]:
        lines.append(f"| {row['label']} | {row['presentIn']}/{row['total']} | {row['ratioPct']}% | {row['classification']} |")

    lines += [
        "",
        "## 3. משתנים דינמיים שזוהו להזרקה מ-`MunicipalityProfile` ומאשף 7 השלבים",
        "",
        "1. **משתני פרופיל רשות (`MunicipalityProfile` — מוחלפים אוטומטית עבור כל רשות בישראל):**",
        "   - שם הרשות (`עיריית באר שבע` → `{{municipality.officialName}}`)",
        "   - מחלקה ומיקום תיבת מכרזים (`מחלקת התקשרויות וביטוח, חדר 129, כיכר מנחם בגין 2` → `{{municipality.departmentName}}`, `{{municipality.tenderBoxLocation}}`)",
        "   - שעות קבלת קהל, טלפון, דוא\"ל מחלקה (`hitkash@br7.org.il` → `{{municipality.contactEmail}}`), דוא\"ל נגישות, קישור תשלום מקוון ועלות רכישת מסמכים ברירת מחדל.",
        "2. **משתנים דינמיים ברמת המכרז (מסומנים בצהוב בטיוטת ה-Word ליועמ\"ש):**",
        "   - מספר מכרז, סוג הליך (מכרז פומבי / פנייה לקבלת הצעות מחיר / קול קורא), קטגוריה, נושא ותקופת התקשרות + אופציות.",
        "   - כנס מציעים / סיור קבלנים (ללא / רשות / חובה כתנאי סף), מכרז מסגרת ומנגנון חלוקת עבודה, מספר זוכים / פיצול זכייה.",
        "   - תנאי סף מנהליים (תאגידים בלבד מול עוסק מורשה) ומקצועיים (שנות ניסיון מפורשות, מחזור כספי, רישיונות).",
        "   - אמות מידה להכרעה (משקלות המסתכמים ל-100%, סף איכות), טבלת רכיבי הצעת המחיר, סכום ותוקף ערבות הצעה.",
        "   - לוחות זמנים מלאים (פרסום, סיור, שאלות הבהרה, מענה לשאלות, הגשה), ערבות ביצוע, הצמדה, מסלול ביטוחים, וסודיות/הגנת פרטיות.",
    ]

    with open(OUT_MD, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")

    print(f"\n✅ Saved empirical analysis to {OUT_JSON} and {OUT_MD}")
    print("\nTop structural frequencies across main Beer Sheva tenders:")
    for row in summary["structuralMatrix"]:
        print(f"  {row['presentIn']:2d}/{row['total']:2d} ({row['ratioPct']:3d}%) | {row['label']} -> {row['classification']}")


if __name__ == "__main__":
    main()
