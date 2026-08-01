import csv
import sys
import os
from datetime import date, datetime
from sqlalchemy import insert, select
from sqlalchemy.orm import Session

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from models import Plane, PlaneTypes, Country

CHUNK_SIZE = 5000

# OpenSky / CSV country names that differ from our countries.name values
COUNTRY_NAME_ALIASES = {
    "Russian Federation": "Russia",
    "Kingdom of the Netherlands": "Netherlands",
    "Republic of Korea": "Korea, South",
    "South Korea": "Korea, South",
    "Czech Republic": "Czechia",
    "Islamic Republic of Iran": "Iran",
    "Viet Nam": "Vietnam",
    "Libyan Arab Jamahiriya": "Libya",
    "Bahamas": "Bahamas, The",
    "United Republic of Tanzania": "Tanzania",
    "Republic of Moldova": "Moldova",
    "Syrian Arab Republic": "Syria",
    "Gambia": "Gambia, The",
    "Brunei Darussalam": "Brunei",
    "Côte d'Ivoire": "Cote d'Ivoire",
    "CÃ´te d''Ivoire": "Cote d'Ivoire",
    "Cote d''Ivoire": "Cote d'Ivoire",
    "Ivory Coast": "Cote d'Ivoire",
    "Democratic Republic of the Congo": "Congo, Dem Rep of the",
    "Democratic Republic Of The Congo": "Congo, Dem Rep of the",
    "Congo": "Congo, Rep of the",
    "The former Yugoslav Republic of Macedonia": "Macedonia",
    "North Macedonia": "Macedonia",
    "Lao People's Democratic Republic": "Laos",
    "Lao People''s Democratic Republic": "Laos",
    "Myanmar": "Burma",
    "Democratic People's Republic of Korea": "Korea, North",
    "Democratic People''s Republic of Korea": "Korea, North",
    "Bosnia and Herzegovina": "Bosnia & Herzegovina",
    "Trinidad and Tobago": "Trinidad & Tobago",
    "Antigua and Barbuda": "Antigua & Barbuda",
    "Saint Vincent and the Grenadines": "St Vincent & the Grenadines",
    "Solomon Islands": "Solomon Is",
    "Cape Verde": "Cabo Verde",
}

# ICAO nationality marks → ISO 3166-1 alpha-2 (longest prefixes first when matching)
REGISTRATION_PREFIX_TO_ISO = {
    "A9C": "BH",
    "4K": "AZ",
    "4L": "GE",
    "4R": "LK",
    "4X": "IL",
    "5A": "LY",
    "5B": "CY",
    "5H": "TZ",
    "5N": "NG",
    "5R": "MG",
    "5T": "MR",
    "5U": "NE",
    "5V": "TG",
    "5W": "WS",
    "5X": "UG",
    "5Y": "KE",
    "6V": "SN",
    "6Y": "JM",
    "7T": "DZ",
    "8P": "BB",
    "8Q": "MV",
    "8R": "GY",
    "9A": "HR",
    "9G": "GH",
    "9H": "MT",
    "9J": "ZM",
    "9K": "KW",
    "9L": "SL",
    "9M": "MY",
    "9N": "NP",
    "9Q": "CD",
    "9U": "BI",
    "9V": "SG",
    "9Y": "TT",
    "A2": "BW",
    "A3": "TO",
    "A5": "BT",
    "A6": "AE",
    "A7": "QA",
    "C2": "NR",
    "C5": "GM",
    "C6": "BS",
    "C9": "MZ",
    "CN": "MA",
    "CP": "BO",
    "CR": "PT",
    "CS": "PT",
    "CU": "CU",
    "CX": "UY",
    "D2": "AO",
    "D4": "CV",
    "D6": "KM",
    "DQ": "FJ",
    "E3": "ER",
    "E5": "CK",
    "E7": "BA",
    "EK": "AM",
    "EP": "IR",
    "ER": "MD",
    "ES": "EE",
    "ET": "ET",
    "EW": "BY",
    "EX": "KG",
    "EY": "TJ",
    "EZ": "TM",
    "HA": "HU",
    "HB": "CH",
    "HC": "EC",
    "HI": "DO",
    "HK": "CO",
    "HL": "KR",
    "HP": "PA",
    "HR": "HN",
    "HS": "TH",
    "HV": "VA",
    "HZ": "SA",
    "JA": "JP",
    "JY": "JO",
    "LN": "NO",
    "LQ": "AR",
    "LV": "AR",
    "LX": "LU",
    "LY": "LT",
    "LZ": "BG",
    "OB": "PE",
    "OD": "LB",
    "OE": "AT",
    "OH": "FI",
    "OK": "CZ",
    "OM": "SK",
    "OO": "BE",
    "OY": "DK",
    "P2": "PG",
    "P4": "AW",
    "PH": "NL",
    "PJ": "CW",
    "PK": "ID",
    "PP": "BR",
    "PR": "BR",
    "PS": "BR",
    "PT": "BR",
    "PU": "BR",
    "RA": "RU",
    "RF": "RU",
    "RP": "PH",
    "SE": "SE",
    "SP": "PL",
    "ST": "SD",
    "SU": "EG",
    "SX": "GR",
    "S2": "BD",
    "S5": "SI",
    "S7": "SC",
    "TC": "TR",
    "TF": "IS",
    "TG": "GT",
    "TI": "CR",
    "TJ": "CM",
    "TL": "CF",
    "TN": "CG",
    "TR": "GA",
    "TS": "TN",
    "TT": "TD",
    "TU": "CI",
    "TY": "BJ",
    "TZ": "ML",
    "UK": "UZ",
    "UR": "UA",
    "V2": "AG",
    "V3": "BZ",
    "V5": "NA",
    "V6": "FM",
    "V7": "MH",
    "V8": "BN",
    "VH": "AU",
    "VN": "VN",
    "VP-B": "BM",
    "VP-C": "KY",
    "VP-L": "VG",
    "VQ-B": "BM",
    "VQ-H": "HK",
    "VQ-T": "TC",
    "VR-B": "BM",
    "VT": "IN",
    "XA": "MX",
    "XB": "MX",
    "XC": "MX",
    "XT": "BF",
    "XU": "KH",
    "XY": "MM",
    "YA": "AF",
    "YI": "IQ",
    "YJ": "VU",
    "YK": "SY",
    "YL": "LV",
    "YN": "NI",
    "YR": "RO",
    "YS": "SV",
    "YU": "RS",
    "YV": "VE",
    "Z3": "MK",
    "ZA": "AL",
    "ZK": "NZ",
    "ZL": "NZ",
    "ZM": "NZ",
    "ZP": "PY",
    "ZS": "ZA",
    "ZT": "ZA",
    "ZU": "ZA",
    "B": "CN",
    "C": "CA",
    "D": "DE",
    "F": "FR",
    "G": "GB",
    "I": "IT",
    "N": "US",
    "P": "KP",
    "Z": "ZW",
}

_SORTED_PREFIXES = sorted(REGISTRATION_PREFIX_TO_ISO.keys(), key=len, reverse=True)

# Single-letter marks that must be followed by '-' (or special US/China rules)
_HYPHEN_SINGLE_LETTER = {"D", "F", "G", "I", "Z", "P"}


def _clean(val) -> str | None:
    if val is None:
        return None
    val = str(val).strip().strip("'").strip()
    if not val or val.lower() == "nan":
        return None
    return val


def _find_column(fieldnames: list[str], name: str) -> str:
    for key in fieldnames:
        if key is None:
            continue
        normalized = key.strip().strip("'").strip('"')
        if normalized == name:
            return key
    raise KeyError(f"Column '{name}' not found in CSV headers: {fieldnames}")


def _parse_date(val: str | None) -> date | None:
    cleaned = _clean(val)
    if not cleaned:
        return None
    try:
        return datetime.strptime(cleaned, "%Y-%m-%d").date()
    except ValueError:
        return None


def _decode_registration_country(registration: str, valid_iso_codes: set[str]) -> str | None:
    normalized = registration.upper().replace(" ", "")
    for prefix in _SORTED_PREFIXES:
        prefix_upper = prefix.upper()
        if not (
            normalized.startswith(prefix_upper + "-")
            or normalized.startswith(prefix_upper)
        ):
            continue

        if len(prefix_upper) == 1:
            if prefix_upper == "N":
                # US N-numbers: N followed by digit
                if len(normalized) < 2 or not normalized[1].isdigit():
                    continue
            elif prefix_upper == "C":
                # Canada: C-F / C-G / C-I / CF / CG / CI
                if not (
                    normalized.startswith("C-")
                    or normalized.startswith("CF")
                    or normalized.startswith("CG")
                    or normalized.startswith("CI")
                ):
                    continue
            elif prefix_upper == "B":
                # China: B-xxxx or B followed by digit
                if not (
                    normalized.startswith("B-")
                    or (len(normalized) > 1 and normalized[1].isdigit())
                ):
                    continue
            elif prefix_upper in _HYPHEN_SINGLE_LETTER:
                if not normalized.startswith(prefix_upper + "-"):
                    continue

        iso = REGISTRATION_PREFIX_TO_ISO[prefix]
        if iso in valid_iso_codes:
            return iso
    return None


def load_aircraft(filename: str, engine):
    with Session(engine) as session:
        icao_to_type_id = {
            icao.upper(): tid
            for icao, tid in session.execute(
                select(PlaneTypes.icao_code, PlaneTypes.id).where(PlaneTypes.icao_code.is_not(None))
            )
            if icao
        }
        name_to_iso = {
            name: iso
            for name, iso in session.execute(select(Country.name, Country.iso_code_2))
        }
        valid_iso_codes = set(name_to_iso.values())

    planes_to_load = []
    skipped_no_reg = 0
    skipped_no_type = 0
    country_from_name = 0
    country_from_prefix = 0
    country_null = 0

    with open(filename, encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        reg_key = _find_column(reader.fieldnames, "registration")
        type_key = _find_column(reader.fieldnames, "typecode")
        country_key = _find_column(reader.fieldnames, "country")
        built_key = _find_column(reader.fieldnames, "built")

        for row in reader:
            registration = _clean(row.get(reg_key))
            if not registration:
                skipped_no_reg += 1
                continue

            typecode = _clean(row.get(type_key))
            if not typecode:
                skipped_no_type += 1
                continue

            plane_type_id = icao_to_type_id.get(typecode.upper())
            if plane_type_id is None:
                skipped_no_type += 1
                continue

            country_name = _clean(row.get(country_key))
            iso = None
            if country_name and country_name in name_to_iso:
                iso = name_to_iso[country_name]
                country_from_name += 1
            elif country_name:
                alias = COUNTRY_NAME_ALIASES.get(country_name)
                if alias and alias in name_to_iso:
                    iso = name_to_iso[alias]
                    country_from_name += 1

            if iso is None:
                iso = _decode_registration_country(registration, valid_iso_codes)
                if iso:
                    country_from_prefix += 1
                else:
                    country_null += 1

            planes_to_load.append({
                "registration": registration,
                "introduction_date": _parse_date(row.get(built_key)),
                "plane_type_id": plane_type_id,
                "registration_country_iso_code": iso,
            })

    with Session(engine) as session:
        try:
            loaded = 0
            for i in range(0, len(planes_to_load), CHUNK_SIZE):
                chunk = planes_to_load[i:i + CHUNK_SIZE]
                session.execute(insert(Plane), chunk)
                loaded += len(chunk)
            session.commit()
            print(
                f"Successfully loaded {loaded} aircraft "
                f"(country from name: {country_from_name}, "
                f"from registration: {country_from_prefix}, "
                f"null: {country_null}; "
                f"skipped no reg: {skipped_no_reg}, no type: {skipped_no_type})."
            )
        except Exception as e:
            session.rollback()
            print(f"Error loading aircraft: {e}")
