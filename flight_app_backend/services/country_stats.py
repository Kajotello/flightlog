"""Country-level metrics for top-N leaderboards and overview lists."""

from __future__ import annotations

from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session, aliased

import models
from services.flight_stats import trim_top_n

COUNTRY_TOP_METRICS = (
    "arrivals",
    "departures",
    "overflights",
    "total_traffic",
    "total_with_overflights",
    "visited_airports",
    "visited_airports_pct",
    "hours_flown",
)


def _count_map(rows) -> dict[str, float]:
    return {iso: float(count) for iso, count in rows if iso is not None}


def _country_base_rows(db: Session) -> list[dict]:
    """One row per country with core activity metrics."""
    countries = db.execute(select(models.Country).order_by(models.Country.name)).scalars().all()

    dep_airport = aliased(models.Airport)
    arr_airport = aliased(models.Airport)

    departures = _count_map(
        db.execute(
            select(dep_airport.iso_country, func.count(models.Flight.id))
            .join(dep_airport, models.Flight.departure_airport_id == dep_airport.id)
            .group_by(dep_airport.iso_country)
        ).all()
    )
    arrivals = _count_map(
        db.execute(
            select(arr_airport.iso_country, func.count(models.Flight.id))
            .join(arr_airport, models.Flight.arrival_airport_id == arr_airport.id)
            .group_by(arr_airport.iso_country)
        ).all()
    )

    over_dep = aliased(models.Airport)
    over_arr = aliased(models.Airport)
    overflights = _count_map(
        db.execute(
            select(
                models.Country.iso_code_2,
                func.count(func.distinct(models.FlightCountrySegment.flight_id)),
            )
            .join(
                models.FlightCountrySegment,
                models.FlightCountrySegment.country_id == models.Country.id,
            )
            .join(models.Flight, models.FlightCountrySegment.flight_id == models.Flight.id)
            .join(over_dep, models.Flight.departure_airport_id == over_dep.id)
            .join(over_arr, models.Flight.arrival_airport_id == over_arr.id)
            .where(over_dep.iso_country != models.Country.iso_code_2)
            .where(over_arr.iso_country != models.Country.iso_code_2)
            .group_by(models.Country.iso_code_2)
        ).all()
    )

    airport_totals = _count_map(
        db.execute(
            select(models.Airport.iso_country, func.count(models.Airport.id))
            .group_by(models.Airport.iso_country)
        ).all()
    )

    visited_airports = _count_map(
        db.execute(
            select(models.Airport.iso_country, func.count(func.distinct(models.Airport.id)))
            .where(
                or_(
                    models.Airport.id.in_(select(models.Flight.departure_airport_id)),
                    models.Airport.id.in_(select(models.Flight.arrival_airport_id)),
                )
            )
            .group_by(models.Airport.iso_country)
        ).all()
    )

    hours = {
        iso: float(seconds or 0.0) / 3600.0
        for iso, seconds in db.execute(
            select(
                models.Country.iso_code_2,
                func.coalesce(
                    func.sum(
                        func.extract(
                            "epoch",
                            models.FlightCountrySegment.exit_time
                            - models.FlightCountrySegment.entry_time,
                        )
                    ),
                    0,
                ),
            )
            .join(
                models.FlightCountrySegment,
                models.FlightCountrySegment.country_id == models.Country.id,
            )
            .group_by(models.Country.iso_code_2)
        ).all()
    }

    rows = []
    for country in countries:
        iso2 = country.iso_code_2
        dep = departures.get(iso2, 0.0)
        arr = arrivals.get(iso2, 0.0)
        over = overflights.get(iso2, 0.0)
        visited = visited_airports.get(iso2, 0.0)
        total_airports = airport_totals.get(iso2, 0.0)
        rows.append(
            {
                "id": country.id,
                "key": country.iso_code_2,
                "name": country.name,
                "iso_code_2": country.iso_code_2,
                "iso_code_3": country.iso_code_3,
                "departures": int(dep),
                "arrivals": int(arr),
                "overflights": int(over),
                "visited_airports": int(visited),
                "airports_total": int(total_airports),
                "visited_airports_pct": (
                    (100.0 * visited / total_airports) if total_airports > 0 else 0.0
                ),
                "hours_flown": hours.get(iso2, 0.0),
            }
        )
    return rows


def country_metric_rows(db: Session, metric: str) -> list[dict]:
    rows = []
    for row in _country_base_rows(db):
        if metric == "arrivals":
            value = float(row["arrivals"])
        elif metric == "departures":
            value = float(row["departures"])
        elif metric == "overflights":
            value = float(row["overflights"])
        elif metric == "total_traffic":
            value = float(row["arrivals"] + row["departures"])
        elif metric == "total_with_overflights":
            value = float(row["arrivals"] + row["departures"] + row["overflights"])
        elif metric == "visited_airports":
            value = float(row["visited_airports"])
        elif metric == "visited_airports_pct":
            value = float(row["visited_airports_pct"])
        elif metric == "hours_flown":
            value = float(row["hours_flown"])
        else:
            raise ValueError(f"Unknown country metric: {metric}")
        rows.append(
            {
                "id": row["id"],
                "key": row["key"],
                "name": row["name"],
                "iso_code_2": row["iso_code_2"],
                "iso_code_3": row["iso_code_3"],
                "value": value,
            }
        )
    return rows


def top_countries(db: Session, n: int, metric: str) -> list[dict]:
    return trim_top_n(country_metric_rows(db, metric), n=n)


def visited_countries(db: Session) -> list[models.Country]:
    """Countries with at least one arrival or departure (not overflights alone)."""
    dep_airport = aliased(models.Airport)
    arr_airport = aliased(models.Airport)

    dep_isos = (
        select(dep_airport.iso_country)
        .select_from(models.Flight)
        .join(dep_airport, models.Flight.departure_airport_id == dep_airport.id)
    )
    arr_isos = (
        select(arr_airport.iso_country)
        .select_from(models.Flight)
        .join(arr_airport, models.Flight.arrival_airport_id == arr_airport.id)
    )
    return list(
        db.execute(
            select(models.Country)
            .where(
                or_(
                    models.Country.iso_code_2.in_(dep_isos),
                    models.Country.iso_code_2.in_(arr_isos),
                )
            )
            .order_by(models.Country.name)
        ).scalars().all()
    )
