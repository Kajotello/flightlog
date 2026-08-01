"""Precompute country / FIR timed segments for a flight trajectory.

FIR vertical bounds are Flight Levels (FL). Trajectory Z is assumed to be in feet,
so FL is converted with: feet = FL * 100.
"""

from datetime import timedelta
from typing import Iterable

from sqlalchemy import delete, select, text
from sqlalchemy.orm import Session

import models

# Merge adjacent segments when the gap is smaller than this (plan: 30s).
SEGMENT_MERGE_GAP = timedelta(seconds=30)

# FIR lower_boundary / upper_boundary are Flight Levels; Z on trajectory is feet.
FL_TO_FEET = 100.0

COUNTRY_SEGMENTS_SQL = text("""
    SELECT
        c.id AS entity_id,
        lower(p) AS entry_time,
        upper(p) AS exit_time
    FROM
        flights f
        JOIN countries c
          ON f.trajectory::tgeompoint && stbox(c.area_simplified::geometry)
        CROSS JOIN LATERAL unnest(
            spans(getTime(atGeometry(f.trajectory::tgeompoint, c.area_simplified::geometry)))
        ) AS p
    WHERE f.id = :id
      AND f.trajectory IS NOT NULL
      AND c.area_simplified IS NOT NULL
    ORDER BY entry_time
""")

# 2D-only FIR crossing (fallback when trajectory has no Z).
FIR_SEGMENTS_2D_SQL = text("""
    SELECT
        fir.id AS entity_id,
        lower(p) AS entry_time,
        upper(p) AS exit_time
    FROM
        flights f
        JOIN firs fir
          ON f.trajectory::tgeompoint && stbox(fir.area::geometry)
        CROSS JOIN LATERAL unnest(
            spans(getTime(atGeometry(f.trajectory::tgeompoint, fir.area::geometry)))
        ) AS p
    WHERE f.id = :id
      AND f.trajectory IS NOT NULL
    ORDER BY entry_time
""")

# Spatial overflight ∩ altitude in [FL*100, FL*100] feet.
# MobilityDB: floatspan via span(...); temporal ∩ via * on tstzspanset.
FIR_SEGMENTS_3D_SQL = text("""
    SELECT
        fir.id AS entity_id,
        lower(p) AS entry_time,
        upper(p) AS exit_time
    FROM
        flights f
        JOIN firs fir
          ON f.trajectory::tgeompoint && stbox(fir.area::geometry)
        CROSS JOIN LATERAL unnest(
            spans(
                getTime(atGeometry(f.trajectory::tgeompoint, fir.area::geometry))
                *
                getTime(
                    atValues(
                        getZ(f.trajectory),
                        span(
                            (fir.lower_boundary * :fl_to_feet)::double precision,
                            (fir.upper_boundary * :fl_to_feet)::double precision,
                            true,
                            true
                        )::floatspan
                    )
                )
            )
        ) AS p
    WHERE f.id = :id
      AND f.trajectory IS NOT NULL
      AND getZ(f.trajectory) IS NOT NULL
    ORDER BY entry_time
""")


def _merge_segments(
    rows: Iterable[tuple],
) -> list[tuple]:
    """Merge adjacent spans for the same entity; snap small gaps between different entities.

    rows: iterable of (entity_id, entry_time, exit_time) ordered by entry_time.
    """
    merged: list[tuple] = []
    for entity_id, start, end in rows:
        if merged and start - merged[-1][2] < SEGMENT_MERGE_GAP:
            prev_id, prev_start, prev_end = merged[-1]
            if prev_id == entity_id:
                merged[-1] = (prev_id, prev_start, end)
                continue
            start = prev_end
        merged.append((entity_id, start, end))
    return merged


def _trajectory_has_z(db: Session, flight_id: int) -> bool:
    result = db.execute(
        text("SELECT getZ(trajectory) IS NOT NULL FROM flights WHERE id = :id"),
        {"id": flight_id},
    ).scalar()
    return bool(result)


def recompute_flight_airspace(db: Session, flight_id: int) -> None:
    """Replace country/FIR segments for a flight from its current trajectory."""
    db.execute(
        delete(models.FlightCountrySegment).where(
            models.FlightCountrySegment.flight_id == flight_id
        )
    )
    db.execute(
        delete(models.FlightFirSegment).where(
            models.FlightFirSegment.flight_id == flight_id
        )
    )

    has_traj = db.execute(
        select(models.Flight.trajectory)
        .where(models.Flight.id == flight_id)
        .where(models.Flight.trajectory.is_not(None))
    ).scalar_one_or_none()
    if has_traj is None:
        return

    country_rows = db.execute(COUNTRY_SEGMENTS_SQL, {"id": flight_id}).fetchall()
    for entity_id, entry_time, exit_time in _merge_segments(country_rows):
        db.add(
            models.FlightCountrySegment(
                flight_id=flight_id,
                country_id=entity_id,
                entry_time=entry_time,
                exit_time=exit_time,
            )
        )

    if _trajectory_has_z(db, flight_id):
        fir_rows = db.execute(
            FIR_SEGMENTS_3D_SQL,
            {"id": flight_id, "fl_to_feet": FL_TO_FEET},
        ).fetchall()
    else:
        fir_rows = db.execute(FIR_SEGMENTS_2D_SQL, {"id": flight_id}).fetchall()

    for entity_id, entry_time, exit_time in _merge_segments(fir_rows):
        db.add(
            models.FlightFirSegment(
                flight_id=flight_id,
                fir_id=entity_id,
                entry_time=entry_time,
                exit_time=exit_time,
            )
        )
