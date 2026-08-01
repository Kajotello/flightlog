import csv
import sys
from collections import Counter

csv.field_size_limit(sys.maxsize)
sys.path.insert(0, ".")
sys.path.insert(0, "..")

from load_aircraft import (
    COUNTRY_NAME_ALIASES,
    REGISTRATION_PREFIX_TO_ISO,
    _clean,
    _find_column,
    _decode_registration_country,
)

with open("app_data/boundaries_converted.csv") as f:
    name_to_iso = {c["country_name"]: c["ISO_code_2"] for c in csv.DictReader(f)}
valid = set(name_to_iso.values())

print("=== ALIAS TARGET CHECK ===")
for src, tgt in COUNTRY_NAME_ALIASES.items():
    status = "OK" if tgt in name_to_iso else "MISSING TARGET"
    print(f"{src!r} -> {tgt!r}: {status}")

missing_iso = sorted({iso for iso in REGISTRATION_PREFIX_TO_ISO.values() if iso not in valid})
print("\n=== PREFIX ISOs NOT IN DB ===", missing_iso)

regs = Counter()
from_name = 0
from_prefix = 0
null = 0
null_countries = Counter()
unmatched_named = Counter()

with open("app_data/aircrafts_filtered.csv") as f:
    r = csv.DictReader(f)
    reg_key = _find_column(r.fieldnames, "registration")
    country_key = _find_column(r.fieldnames, "country")
    type_key = _find_column(r.fieldnames, "typecode")
    print("keys", repr(reg_key), repr(country_key), repr(type_key))
    for row in r:
        registration = _clean(row.get(reg_key))
        if not registration:
            continue
        regs[registration] += 1
        country_name = _clean(row.get(country_key))
        iso = None
        if country_name and country_name in name_to_iso:
            iso = name_to_iso[country_name]
            from_name += 1
        elif country_name:
            alias = COUNTRY_NAME_ALIASES.get(country_name)
            if alias and alias in name_to_iso:
                iso = name_to_iso[alias]
                from_name += 1
            else:
                unmatched_named[country_name] += 1
        if iso is None:
            iso = _decode_registration_country(registration, valid)
            if iso:
                from_prefix += 1
            else:
                null += 1
                null_countries[country_name or "(empty)"] += 1

print("\nfrom_name", from_name, "from_prefix", from_prefix, "null", null)
print("dup regs", sum(1 for c in regs.values() if c > 1))
print("\nunmatched named countries (before prefix):")
for c, n in unmatched_named.most_common(50):
    print(n, repr(c))
print("\nnull by country:")
for c, n in null_countries.most_common(30):
    print(n, repr(c))

with open("app_data/plane_types.csv") as f:
    icaos = {
        (r["icao"] or "").strip().upper()
        for r in csv.DictReader(f)
        if (r["icao"] or "").strip()
    }
matched = 0
unmatched_tc = Counter()
total = 0
with open("app_data/aircrafts_filtered.csv") as f:
    r = csv.DictReader(f)
    type_key = _find_column(r.fieldnames, "typecode")
    for row in r:
        tc = _clean(row.get(type_key))
        if not tc:
            continue
        total += 1
        if tc.upper() in icaos:
            matched += 1
        else:
            unmatched_tc[tc.upper()] += 1
print("\ntype match", matched, "/", total)
print("unmatched sample", unmatched_tc.most_common(10))
