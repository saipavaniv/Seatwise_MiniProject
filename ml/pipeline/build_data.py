"""Build the processed data that Seatwise loads into Postgres.

Inputs (all public, see docs/DATA.md):
  * the dataset pack folder (AISHE master, NIRF 2017-2025, JoSAA 2016-2020, city coordinates)
  * data/raw/josaa/*.csv: official JoSAA final-round OR-CR exports, 2019-2024

Outputs in data/processed/:
  institutions.csv      one row per AISHE institution (+ JoSAA institutes AISHE lacks)
  nirf.csv              NIRF Overall rank history with the five parameter scores
  programmes.csv        JoSAA programmes per institute
  cutoffs.csv           JoSAA final-round opening/closing ranks 2016-2024 (AI/OS/HS quotas)
  josaa_match.csv       how each JoSAA institute name was matched to an AISHE code (for review)

Run:  python ml/pipeline/build_data.py --pack "C:/.../lantern_dataset"
"""
from __future__ import annotations

import argparse
import hashlib
import pathlib
import re

import pandas as pd
from rapidfuzz import fuzz, process

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "data" / "processed"
RAW_JOSAA = ROOT / "data" / "raw" / "josaa"

STATES = [
    "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
    "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
    "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
    "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
    "Uttar Pradesh", "Uttarakhand", "West Bengal",
]
STATE_RX = re.compile(r"\b(" + "|".join(re.escape(s.lower()) for s in sorted(STATES, key=len, reverse=True)) + r")\b")

# City -> state for JoSAA institutes whose names carry only a city.
CITY_STATE = {
    "silchar": "Assam", "guwahati": "Assam", "kokrajhar": "Assam", "tezpur": "Assam", "ranchi": "Jharkhand", "dhanbad": "Jharkhand",
    "jamshedpur": "Jharkhand", "patna": "Bihar", "bhagalpur": "Bihar", "gwalior": "Madhya Pradesh", "bhopal": "Madhya Pradesh",
    "jabalpur": "Madhya Pradesh", "indore": "Madhya Pradesh", "allahabad": "Uttar Pradesh", "prayagraj": "Uttar Pradesh",
    "lucknow": "Uttar Pradesh", "kanpur": "Uttar Pradesh", "varanasi": "Uttar Pradesh", "una": "Himachal Pradesh",
    "hamirpur": "Himachal Pradesh", "mandi": "Himachal Pradesh", "kurukshetra": "Haryana", "sonepat": "Haryana", "sonipat": "Haryana",
    "jalandhar": "Punjab", "ropar": "Punjab", "rupnagar": "Punjab", "jaipur": "Rajasthan", "kota": "Rajasthan", "jodhpur": "Rajasthan",
    "surat": "Gujarat", "vadodara": "Gujarat", "gandhinagar": "Gujarat", "nagpur": "Maharashtra", "pune": "Maharashtra",
    "mumbai": "Maharashtra", "bombay": "Maharashtra", "warangal": "Telangana", "hyderabad": "Telangana", "tadepalligudem": "Andhra Pradesh",
    "tirupati": "Andhra Pradesh", "kurnool": "Andhra Pradesh", "sri city": "Andhra Pradesh", "chittoor": "Andhra Pradesh",
    "trichy": "Tamil Nadu", "tiruchirappalli": "Tamil Nadu", "chennai": "Tamil Nadu", "madras": "Tamil Nadu", "kancheepuram": "Tamil Nadu",
    "tiruchirapalli": "Tamil Nadu", "surathkal": "Karnataka", "dharwad": "Karnataka", "raichur": "Karnataka", "bangalore": "Karnataka",
    "calicut": "Kerala", "kottayam": "Kerala", "palakkad": "Kerala", "trivandrum": "Kerala", "thiruvananthapuram": "Kerala",
    "rourkela": "Odisha", "bhubaneswar": "Odisha", "berhampur": "Odisha", "durgapur": "West Bengal", "kalyani": "West Bengal",
    "kharagpur": "West Bengal", "shibpur": "West Bengal", "howrah": "West Bengal", "raipur": "Chhattisgarh", "bhilai": "Chhattisgarh",
    "agartala": "Tripura", "aizawl": "Mizoram", "imphal": "Manipur", "senapati": "Manipur", "shillong": "Meghalaya",
    "dimapur": "Nagaland", "itanagar": "Arunachal Pradesh", "yupia": "Arunachal Pradesh", "srinagar": "Jammu and Kashmir",
    "jammu": "Jammu and Kashmir", "roorkee": "Uttarakhand", "uttarakhand": "Uttarakhand", "pauri": "Uttarakhand", "goa": "Goa",
    "puducherry": "Puducherry", "karaikal": "Puducherry", "delhi": "Delhi", "ravangla": "Sikkim", "sikkim": "Sikkim", "aurangabad": "Maharashtra", "thanjavur": "Tamil Nadu", "hatia": "Jharkhand", "deoghar": "Jharkhand",
    "jalpaiguri": "West Bengal", "dumka": "Jharkhand", "deoghar": "Jharkhand", "nagaland": "Nagaland", "bhadohi": "Uttar Pradesh",
    "amethi": "Uttar Pradesh", "rae bareli": "Uttar Pradesh", "mesra": "Jharkhand", "jabalpur ": "Madhya Pradesh", "anand": "Gujarat",
    "chandigarh": "Chandigarh", "sangrur": "Punjab", "longowal": "Punjab", "murthal": "Haryana", "palwal": "Haryana", "gurgaon": "Haryana",
    "sultanpur": "Uttar Pradesh", "gorakhpur": "Uttar Pradesh", "bhavnagar": "Gujarat", "nagaur": "Rajasthan", "banasthali": "Rajasthan",
    "ajmer": "Rajasthan", "jhansi": "Uttar Pradesh", "bhimtal": "Uttarakhand", "dehradun": "Uttarakhand", "agra": "Uttar Pradesh",
    "tumkur": "Karnataka", "manipal": "Karnataka", "solan": "Himachal Pradesh", "kalaburagi": "Karnataka", "nellore": "Andhra Pradesh",
    "kakinada": "Andhra Pradesh", "nagpur ": "Maharashtra", "naya raipur": "Chhattisgarh", "lakhimpur": "Assam", "bodoland": "Assam",
}

FORCED = {
    # JoSAA name -> AISHE code, for names the fuzzy match cannot settle (each checked by hand against the AISHE list).
    # Several JoSAA spellings of one institute may point at the same code: their cut-off series then join up.
    "Indian Institute of Technology Bombay": "U-0306",
    "Indian Institute of Technology Madras": "U-0456",
    "Indian School of Mines Dhanbad": "U-0205",
    "National Institute of Technology Karnataka, Surathkal": "U-0237",
    "Birla Institute of Technology, Mesra, Ranchi": "U-0202",
    "INDIAN INSTITUTE OF INFORMATION TECHNOLOGY SENAPATI MANIPUR": "U-0770",
    "Indian Institute of Information Technology Manipur": "U-0770",
    "Indian Institute of Information Technology(IIIT) Kilohrad, Sonepat, Haryana": "U-0800",
    "Indian Institute of Information Technology(IIIT), Sri City, Chittoor District, Andhra Pradesh": "U-0760",
    "Indian Institute of Information Technology(IIIT), Sri City, Chittoor District, Andra Pradesh": "U-0760",
    "Indian Institute of Information Technology (IIIT), Sri City, Chittoor": "U-0760",
    "Indian Institute of Information Technology Tiruchirappalli": "U-0754",
    "Indian Institute of Information Technology Srirangam, Tiruchirappalli": "U-0754",
    "Pt. Dwarka Prasad Mishra Indian Institute of Information Technology, Design & Manufacture Jabalpur": "U-0286",
    "International Institute of Information Technology, Naya Raipur": "U-0970",
    "Sant Longowal Institute of Engineering and Technology": "U-0384",
    "North Eastern Regional Institute of Science and Technology, Nirjuli-791109 (Itanagar),Arunachal Pradesh": "U-0046",
    "National Institute of Food Technology Entrepreneurship and Management, Kundli": "U-0989",
    "National Institute of Food Technology Entrepreneurship and Management, Sonepat, Haryana": "U-0989",
    "National Institute of Food Technology Entrepreneurship and Management, Thanjavur": "U-1317",
    "National Institute of Food Technology, Entrepreneurship and Management (NIFTEM) - Thanjavur": "U-1317",
    "Central University of Rajasthan, Rajasthan": "U-0392",
    "Central University of Haryana": "U-0158",
    "CU Jharkhand": "U-0204",
    "Shri Mata Vaishno Devi University, Katra, Jammu & Kashmir": "U-0201",
    "University of Hyderabad": "U-0042",
    "School of Engineering, Tezpur University, Napaam, Tezpur": "U-0056",
    "Institute of Technology, Guru Ghasidas Vishwavidyalaya (A Central University), Bilaspur, (C.G.)": "U-0085",
    "School of Studies of Engineering and Technology, Guru Ghasidas Vishwavidyalaya, Bilaspur": "U-0085",
    "Ghani Khan Choudhary Institute of Engineering and Technology, Malda, West Bengal": "S-14559",
    "Pondicherry Engineering College, Puducherry": "U-1245",
    "Puducherry Technological University, Puducherry": "U-1245",
    "HNB Garhwal University Srinagar (Garhwal)": "U-0557",
    "Institute of Engineering and Technology, Dr. H. S. Gour University. Sagar (A Central University)": "U-0271",
    "J.K. Institute of Applied Physics & Technology, Department of Electronics & Communication, University of Allahabad- Allahabad": "U-0548",
}


def plain(n: str) -> str:
    n = n.lower().replace("lndian", "indian").replace("&", " and ")
    n = re.sub(r"\(.*?\)", " ", n)
    n = re.sub(r"[^a-z0-9 ]+", " ", n)
    return re.sub(r"\s+", " ", n).strip()


def no_state(n: str) -> str:
    return re.sub(r"\s+", " ", STATE_RX.sub(" ", n)).strip()


def slugify(s: str) -> str:
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")


def split_program(p: str) -> tuple[str, str, str, int]:
    """'Computer Science and Engineering (4 Years, Bachelor of Technology)' -> branch, degree, short, years."""
    m = re.match(r"^(.*)\((\d+)\s*Years?,\s*(.*)\)\s*$", p.strip())
    if not m:
        return p.strip(), "", "", 4
    branch, years, degree = m.group(1).strip(), int(m.group(2)), m.group(3).strip()
    short = {
        "Bachelor of Technology": "B.Tech", "Bachelor of Architecture": "B.Arch", "Bachelor of Science": "B.S.",
        "Bachelor and Master of Technology (Dual Degree)": "B.Tech + M.Tech", "Integrated Master of Science": "Int. M.Sc",
        "Integrated M.Tech": "Int. M.Tech", "Bachelor of Planning": "B.Plan", "Bachelor of Design": "B.Des",
    }.get(degree, degree)
    return branch, degree, short, years


def load_josaa(pack: pathlib.Path) -> pd.DataFrame:
    official = pd.concat([pd.read_csv(f) for f in sorted(RAW_JOSAA.glob("*.csv"))], ignore_index=True)
    official = official.rename(columns={"category": "seat_type", "orank": "opening_rank", "crank": "closing_rank"})
    official["source"] = "JoSAA OR-CR final round (josaa.nic.in)"
    for c in ("opening_rank", "closing_rank"):
        s = official[c].astype(str)
        official[c + "_prep"] = s.str.endswith("P")
        official[c] = pd.to_numeric(s.str.rstrip("P"), errors="coerce")
    official = official[["year", "round", "institute", "program", "quota", "seat_type", "gender", "opening_rank", "closing_rank", "closing_rank_prep", "source"]]

    older = pd.read_csv(pack / "josaa_cutoffs_final_round_2016_2020.csv")
    older = older[older.year < official.year.min()].copy()
    older["closing_rank_prep"] = older["closing_rank_preparatory"].astype(str).str.lower().eq("true")
    older["source"] = "JoSAA final round via seshaljain/josaa-scrape"
    older = older[["year", "round", "institute", "program", "quota", "seat_type", "gender", "opening_rank", "closing_rank", "closing_rank_prep", "source"]]

    df = pd.concat([older, official], ignore_index=True)
    df["institute"] = df.institute.str.replace(r"\s+", " ", regex=True).str.strip(" ,")
    df["program"] = df.program.str.replace(r"\s+", " ", regex=True).str.strip()
    df["gender"] = df.gender.fillna("Gender-Neutral").map(lambda g: "Female" if str(g).startswith("Female") else "Neutral")
    df = df[df.quota.isin(["AI", "OS", "HS"])].dropna(subset=["closing_rank"])
    df = df[~df.closing_rank_prep]  # preparatory-list ranks are a different scale; leave them out
    df["institute_type"] = df.institute.map(institute_type)
    return df


def institute_type(name: str) -> str:
    n = name.lower()
    if n.startswith("indian institute of technology") or "(ism)" in n:
        return "IIT"
    if n.startswith("national institute of technology") or "malaviya national" in n or "maulana azad national" in n or "motilal nehru national" in n or "sardar vallabhbhai national" in n or "visvesvaraya national" in n or "dr. b r ambedkar national" in n or "dr. b. r. ambedkar national" in n:
        return "NIT"
    if "indian institute of information technology" in n or "iiit" in n or "information technology, design and manufacturing" in n:
        return "IIIT"
    if "indian institute of engineering science and technology" in n:
        return "NIT"
    return "GFTI"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pack", default=str(ROOT.parent / "11_data_college" / "lantern_dataset"))
    args = ap.parse_args()
    pack = pathlib.Path(args.pack)
    OUT.mkdir(parents=True, exist_ok=True)

    # ---------- AISHE master ----------
    inst = pd.read_csv(pack / "institutions_master.csv", low_memory=False, dtype=str)
    inst["year_established"] = pd.to_numeric(inst.year_established, errors="coerce").astype("Int64")
    inst = inst.drop_duplicates("aishe_code")
    for c in ("name", "district", "state", "website", "university_name"):
        inst[c] = inst[c].astype("string").str.replace(r"\s+", " ", regex=True).str.strip()
    inst["management"] = inst.management.replace({"-": pd.NA})
    inst.loc[inst.year_established.notna() & ((inst.year_established < 1800) | (inst.year_established > 2026)), "year_established"] = pd.NA

    # ---------- NIRF ----------
    nirf = pd.read_csv(pack / "nirf_overall_2017_2025.csv")
    nirf = nirf.rename(columns={
        "teaching_learning_resources": "tlr", "research_professional_practice": "rpc", "graduation_outcomes": "go",
        "outreach_inclusivity": "oi", "perception": "pr",
    })
    latest = nirf.dropna(subset=["aishe_code"]).sort_values("year").groupby("aishe_code").tail(1).set_index("aishe_code")
    inst["nirf_year"] = inst.aishe_code.map(latest.year).astype("Int64")
    inst["nirf_rank"] = inst.aishe_code.map(latest.nirf_rank).astype("Int64")
    inst["nirf_score"] = inst.aishe_code.map(latest.nirf_score)
    inst["city"] = inst.aishe_code.map(latest.city)
    years_ranked = nirf.dropna(subset=["aishe_code"]).groupby("aishe_code").year.nunique()
    inst["nirf_years_ranked"] = inst.aishe_code.map(years_ranked).fillna(0).astype(int)

    # ---------- JoSAA ----------
    cut = load_josaa(pack)
    names = sorted(cut.institute.unique())
    pool = inst[inst.name.notna()].copy()
    keys: dict[str, str] = {}
    # Prefer universities and standalone institutes: IITs/NITs are registered as universities in AISHE.
    pool["_pri"] = pool.institution_category.map({"University": 0, "Standalone institution": 1, "R&D institute": 2}).fillna(3)
    pool = pool.sort_values("_pri")
    for code, n, dist in zip(pool.aishe_code, pool.name, pool.district.fillna("")):
        p = plain(n)
        if len(p.split()) < 3:
            continue
        keys.setdefault(p, code)
        d = plain(dist)
        if d and d not in p:
            keys.setdefault(f"{p} {d}", code)
    choices = list(keys)
    rows, mapping = [], {}
    for name in names:
        if name in FORCED:
            mapping[name] = FORCED[name]
            rows.append((name, FORCED[name], "", 100.0, "forced"))
            continue
        best = None
        trimmed = plain(re.sub(r",\s*[^,]*$", "", name)) if STATE_RX.search(plain(name.split(",")[-1])) and "," in name else plain(name)
        for k in {plain(name), trimmed}:
            hit = process.extractOne(k, choices, scorer=fuzz.token_sort_ratio, processor=None)
            if hit and (best is None or hit[1] > best[1]):
                best = hit
        if best and best[1] >= 93:
            mapping[name] = keys[best[0]]
            rows.append((name, keys[best[0]], best[0], best[1], "fuzzy"))
        else:
            rows.append((name, "", best[0] if best else "", best[1] if best else 0, "unmatched"))
    # One AISHE record per JoSAA institute: on collision keep the closest name.
    by_code: dict[str, list[tuple[str, float]]] = {}
    for n, c, _, s, how in rows:
        if c:
            by_code.setdefault(c, []).append((n, s))
    for c, lst in by_code.items():
        if len(lst) > 1:
            keep = max(lst, key=lambda x: x[1])[0]
            for n, _ in lst:
                if n != keep and n not in FORCED:
                    mapping.pop(n, None)
    match = pd.DataFrame(rows, columns=["josaa_name", "aishe_code", "matched_key", "score", "how"])
    match["aishe_code"] = match.josaa_name.map(mapping).fillna("")
    match.to_csv(OUT / "josaa_match.csv", index=False)

    # JoSAA institutes the AISHE export lacks become records with a JOSAA- code, flagged in the UI.
    extra = []
    for name in names:
        if name in mapping:
            continue
        low = plain(name)
        state = next((STATES[[s.lower() for s in STATES].index(m.group(0))] for m in STATE_RX.finditer(low)), None)
        if not state:
            state = next((v for k, v in CITY_STATE.items() if re.search(r"\b" + re.escape(k.strip()) + r"\b", low)), None)
        code = "JOSAA-" + hashlib.md5(name.encode()).hexdigest()[:8].upper()
        mapping[name] = code
        extra.append({"aishe_code": code, "name": name.replace("lndian", "Indian").rstrip(". "), "institution_category": "Standalone institution", "state": state or "Unknown",
                      "management": "Central Government", "nirf_years_ranked": 0})
    if extra:
        inst = pd.concat([inst, pd.DataFrame(extra)], ignore_index=True)
    cut["aishe_code"] = cut.institute.map(mapping)

    jtype = cut.drop_duplicates("institute").set_index("institute").institute_type
    code_type = {mapping[n]: jtype[n] for n in names}
    code_jname = {mapping[n]: n for n in names}
    inst["josaa_type"] = inst.aishe_code.map(code_type)
    inst["josaa_name"] = inst.aishe_code.map(code_jname)

    # City: NIRF city, else district.
    inst["city"] = inst.city.fillna(inst.district)

    # Display name: the name people know. NIRF's name, else JoSAA's, else AISHE's (AISHE lists IIT Bombay as "IIT, Mumbai").
    nirf_name = nirf.dropna(subset=["aishe_code"]).sort_values("year").groupby("aishe_code").tail(1).set_index("aishe_code").name
    inst["aishe_name"] = inst.name
    jn = inst.josaa_name.where(inst.josaa_name.notna() & ~inst.aishe_code.str.startswith("JOSAA-"))
    jn = jn.str.replace(r"\s*\((?:IIIT|IIHT|NIFTEM|CSVTU Bhilai|IIITVICD)\)\s*", " ", regex=True).str.replace(r"\s+", " ", regex=True).str.strip()
    inst["name"] = inst.aishe_code.map(nirf_name).fillna(jn).fillna(inst.name)

    # Slugs: name + district, unique.
    def slug_for(name: str, district: str) -> str:
        n, d = slugify(name or "institution"), slugify(district or "")
        return (n if not d or d in n else f"{n}-{d}")[:80].strip("-")

    base = pd.Series([slug_for(n, d) for n, d in zip(inst.name.fillna(""), inst.district.fillna(""))], index=inst.index)
    dup = base.duplicated(keep=False)
    inst["slug"] = base.where(~dup, base + "-" + inst.aishe_code.str.lower().str.replace(r"[^a-z0-9]", "", regex=True))

    # ---------- programmes + cutoffs ----------
    progs = cut.drop_duplicates(["aishe_code", "program"])[["aishe_code", "program"]].copy()
    parts = progs.program.map(split_program)
    progs["branch"] = parts.map(lambda x: x[0])
    progs["degree"] = parts.map(lambda x: x[1])
    progs["degree_short"] = parts.map(lambda x: x[2])
    progs["duration_years"] = parts.map(lambda x: x[3])
    progs["programme_id"] = (progs.aishe_code + "|" + progs.program).map(lambda s: "jp_" + hashlib.md5(s.encode()).hexdigest()[:14])
    yrs = cut.groupby(["aishe_code", "program"]).year.agg(["min", "max"]).reset_index()
    progs = progs.merge(yrs, on=["aishe_code", "program"]).rename(columns={"min": "first_year", "max": "last_year"})
    progs.to_csv(OUT / "programmes.csv", index=False)

    cut = cut.merge(progs[["aishe_code", "program", "programme_id"]], on=["aishe_code", "program"])
    cut = cut.sort_values(["programme_id", "quota", "seat_type", "gender", "year"])
    cut = cut.drop_duplicates(["programme_id", "quota", "seat_type", "gender", "year"], keep="last")
    cut[["programme_id", "year", "round", "quota", "seat_type", "gender", "opening_rank", "closing_rank", "source"]].astype(
        {"opening_rank": "Int64", "closing_rank": "Int64"}).to_csv(OUT / "cutoffs.csv", index=False)

    cols = ["aishe_code", "slug", "name", "aishe_name", "institution_category", "state", "district", "city", "urban_rural", "college_type", "management",
            "year_established", "website", "university_aishe_code", "university_name", "university_type", "nirf_year", "nirf_rank",
            "nirf_score", "nirf_years_ranked", "josaa_type", "josaa_name"]
    inst[cols].to_csv(OUT / "institutions.csv", index=False)
    nirf[["year", "nirf_rank", "nirf_score", "name", "city", "state", "aishe_code", "nirf_id", "tlr", "rpc", "go", "oi", "pr"]].to_csv(OUT / "nirf.csv", index=False)

    print(f"institutions {len(inst):,} ({len(extra)} JoSAA-only)  nirf rows {len(nirf)}  programmes {len(progs)}  cutoff rows {len(cut):,} ({cut.year.min()}-{cut.year.max()})")
    print(f"JoSAA institutes {len(names)}: matched to AISHE {len(names) - len(extra)}, added {len(extra)}")


if __name__ == "__main__":
    main()
