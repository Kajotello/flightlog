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
} from 'recharts';
import { Paper, Typography } from '@mui/material';
import type { Flight } from '../../types';


interface TelemetryChartProps {
  flight: Flight;
  selectedTimeIndex?: number;
  onTimeIndexChange?: (index: number) => void;
}

export default function TelemetryChart({
  flight,
  selectedTimeIndex,
  onTimeIndexChange,
}: TelemetryChartProps) {
  // Check if telemetry data exists and is valid
  console.log(flight, selectedTimeIndex)

  const mergeTelemetry = (rawSpeedStr, rawAltStr) => {
    const dataMap = new Map();
  
    const process = (str, key) => {
      str.slice(1, -1).split(', ').forEach(entry => {
        const [value, timestamp] = entry.split('@');
        // Convert "2024-01-01 12:00:00+00" to Unix Milliseconds
        const timeMs = new Date(timestamp).getTime(); 
        
        if (!dataMap.has(timeMs)) {
          dataMap.set(timeMs, { 
            timeMs, 
            displayTime: timestamp.split(' ')[1].split('+')[0], 
            speed: null, 
            altitude: null 
          });
        }
        dataMap.get(timeMs)[key] = Number(value);
      });
    };
  
    process(rawSpeedStr, 'speed');
    process(rawAltStr, 'altitude');
  
    return Array.from(dataMap.values())
      .sort((a, b) => a.timeMs - b.timeMs)
      .map((item, index) => ({ ...item, index }));
    };
  
    const data = mergeTelemetry(flight.groundSpeed, flight.altitude) 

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

 

  return (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Typography variant="h6" gutterBottom>
        Flight Telemetry
      </Typography>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart
          data={data}
          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          onClick={(e: any) => {
            if (e?.activePayload?.[0]?.payload?.index !== undefined && onTimeIndexChange) {
              const index = e.activePayload[0].payload.index;
              onTimeIndexChange(index);
            }
          }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey="timeMs" 
            type="number" 
            domain={['dataMin', 'dataMax']} 
            tickFormatter={(unixTime) => new Date(unixTime).toLocaleTimeString()}
            scale="time"
          />
          <YAxis yAxisId="left" label={{ value: 'Altitude (ft)', angle: -90, position: 'insideLeft' }} />
          <YAxis yAxisId="right" orientation="right" label={{ value: 'Speed (kts)', angle: 90, position: 'insideRight' }} />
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
              x={data[selectedTimeIndex].time}
              stroke="#ff0000"
              strokeDasharray="3 3"
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </Paper>
  );
}

