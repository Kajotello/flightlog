import { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
  Label,
} from 'recharts';
import { Box, Paper, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import type { Flight } from '../../types';
import { getFlagEmoji } from '../../utils/flagEmoji';

interface TelemetryChartProps {
  flight: Flight;
  selectedTimeIndex?: number;
  onTimeIndexChange?: (index: number) => void;
}

type OverlayMode = 'countries' | 'firs';

interface TelemetryPoint {
  timeMs: number;
  displayTime: string;
  speed: number | null;
  altitude: number | null;
  index: number;
}

interface OverlaySegment {
  key: string;
  label: string;
  startMs: number;
  endMs: number;
}

function mergeTelemetry(
  rawSpeedStr: string | null | undefined,
  rawAltStr: string | null | undefined
): TelemetryPoint[] {
  const dataMap = new Map<number, Omit<TelemetryPoint, 'index'>>();

  const process = (str: string | null | undefined, key: 'speed' | 'altitude') => {
    if (!str || str.length < 2) return;

    // MobilityDB tsample text: "{value@timestamp, value@timestamp, ...}" or "[...]"
    const body = str.trim().replace(/^[{\[]/, '').replace(/[}\]]$/, '');
    if (!body) return;

    body.split(', ').forEach((entry) => {
      const at = entry.lastIndexOf('@');
      if (at < 0) return;
      const value = entry.slice(0, at);
      const timestamp = entry.slice(at + 1);
      const timeMs = new Date(timestamp).getTime();
      if (!Number.isFinite(timeMs)) return;

      if (!dataMap.has(timeMs)) {
        const timePart = timestamp.includes(' ')
          ? timestamp.split(' ')[1]?.split('+')[0] ?? timestamp
          : timestamp;
        dataMap.set(timeMs, {
          timeMs,
          displayTime: timePart,
          speed: null,
          altitude: null,
        });
      }
      const numeric = Number(value);
      dataMap.get(timeMs)![key] = Number.isFinite(numeric) ? numeric : null;
    });
  };

  process(rawSpeedStr, 'speed');
  process(rawAltStr, 'altitude');

  return Array.from(dataMap.values())
    .sort((a, b) => a.timeMs - b.timeMs)
    .map((item, index) => ({ ...item, index }));
}

const COLOR_PALETTE = [
  'rgba(31, 119, 180, 0.3)',
  'rgba(255, 127, 14, 0.3)',
  'rgba(44, 160, 44, 0.3)',
  'rgba(214, 39, 40, 0.3)',
  'rgba(148, 103, 189, 0.3)',
  'rgba(140, 86, 75, 0.3)',
  'rgba(227, 119, 194, 0.3)',
  'rgba(127, 127, 127, 0.3)',
  'rgba(188, 189, 34, 0.3)',
  'rgba(23, 190, 207, 0.3)',
  'rgba(174, 199, 232, 0.3)',
  'rgba(255, 187, 120, 0.3)',
  'rgba(152, 223, 138, 0.3)',
  'rgba(255, 152, 150, 0.3)',
  'rgba(197, 176, 213, 0.3)',
  'rgba(196, 156, 148, 0.3)',
  'rgba(247, 182, 210, 0.3)',
  'rgba(199, 199, 199, 0.3)',
  'rgba(219, 219, 141, 0.3)',
  'rgba(158, 218, 229, 0.3)',
];

export default function TelemetryChart({
  flight,
  selectedTimeIndex,
  onTimeIndexChange,
}: TelemetryChartProps) {
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('countries');
  const data = mergeTelemetry(flight.groundSpeed, flight.altitude);

  const overlaySegments = useMemo<OverlaySegment[]>(() => {
    if (overlayMode === 'firs') {
      return (flight.firsFlown ?? []).map((seg, i) => ({
        key: `fir-${seg.firIcaoCode}-${i}`,
        label: seg.firIcaoCode || seg.firName,
        startMs: seg.start.getTime(),
        endMs: seg.end.getTime(),
      }));
    }

    return (flight.countriesFlown ?? []).map((seg, i) => ({
      key: `country-${seg.countryISOCode}-${i}`,
      label: `${seg.countryName} ${getFlagEmoji(seg.countryISOCode)}`,
      startMs: seg.start.getTime(),
      endMs: seg.end.getTime(),
    }));
  }, [flight.countriesFlown, flight.firsFlown, overlayMode]);

  if (data.length === 0) {
    return (
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Flight Telemetry
        </Typography>
        <Typography variant="body2" color="text.secondary">
          No valid telemetry data available for this flight.
        </Typography>
      </Paper>
    );
  }

  const dataMin = data[0].timeMs;
  const dataMax = data[data.length - 1].timeMs;

  return (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap',
          mb: 1,
        }}
      >
        <Typography variant="h6">Flight Telemetry</Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={overlayMode}
          onChange={(_, next: OverlayMode | null) => {
            if (next) setOverlayMode(next);
          }}
          aria-label="Airspace overlay"
        >
          <ToggleButton value="countries">Countries flown</ToggleButton>
          <ToggleButton value="firs">FIRs flown</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {overlaySegments.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {overlayMode === 'firs'
            ? 'No FIR segments available for this flight.'
            : 'No country segments available for this flight.'}
        </Typography>
      )}

      <ResponsiveContainer width="100%" height={300}>
        <LineChart
          data={data}
          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          onClick={(e: unknown) => {
            const event = e as { activePayload?: Array<{ payload?: { index?: number } }> };
            const index = event?.activePayload?.[0]?.payload?.index;
            if (index !== undefined && onTimeIndexChange) {
              onTimeIndexChange(index);
            }
          }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="timeMs"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(unixTime: number) => new Date(unixTime).toLocaleTimeString()}
            scale="time"
          />
          {overlaySegments.map((seg, i) => {
            const x1 = Math.max(seg.startMs, dataMin);
            const x2 = Math.min(seg.endMs, dataMax);
            if (!Number.isFinite(x1) || !Number.isFinite(x2) || x2 <= x1) return null;

            return (
              <ReferenceArea
                key={seg.key}
                x1={x1}
                x2={x2}
                yAxisId="left"
                fill={COLOR_PALETTE[i % COLOR_PALETTE.length]}
                strokeOpacity={0.3}
              >
                <Label
                  value={seg.label}
                  position="insideTop"
                  fill="#666"
                  fontSize={12}
                  offset={10}
                />
              </ReferenceArea>
            );
          })}
          <YAxis
            domain={[0, (dataMaxValue: number) => dataMaxValue + 5000]}
            yAxisId="left"
            label={{ value: 'Altitude (ft)', angle: -90, position: 'insideLeft' }}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            label={{ value: 'Speed (kts)', angle: 90, position: 'insideRight' }}
          />
          <Tooltip />
          <Legend />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="altitude"
            stroke="#8884d8"
            name="Altitude (ft)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            connectNulls
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="speed"
            stroke="#82ca9d"
            name="Speed (kts)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            connectNulls
          />
          {selectedTimeIndex !== undefined && data[selectedTimeIndex] && (
            <ReferenceLine
              x={data[selectedTimeIndex].timeMs}
              stroke="#ff0000"
              strokeDasharray="3 3"
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </Paper>
  );
}
