import { useEffect, useMemo, useState } from 'react';
import { Autocomplete, CircularProgress, TextField } from '@mui/material';
import { searchAirports, type BackendAirport } from '../../utils/api';

function airportLabel(airport: BackendAirport): string {
  const code = airport.iata_code || airport.icao_code || String(airport.id);
  const place = [airport.municipality, airport.iso_country].filter(Boolean).join(', ');
  return place ? `${code} — ${airport.name} (${place})` : `${code} — ${airport.name}`;
}

interface AirportAutocompleteProps {
  label: string;
  value: BackendAirport | null;
  onChange: (airport: BackendAirport | null) => void;
  required?: boolean;
  disabled?: boolean;
  sx?: object;
}

export default function AirportAutocomplete({
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  sx,
}: AirportAutocompleteProps) {
  const [inputValue, setInputValue] = useState('');
  const [options, setOptions] = useState<BackendAirport[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = inputValue.trim();
    if (term.length < 2) {
      setOptions(value ? [value] : []);
      return;
    }

    let cancelled = false;
    const handle = window.setTimeout(async () => {
      setLoading(true);
      try {
        const results = await searchAirports(term);
        if (!cancelled) {
          setOptions(results);
        }
      } catch {
        if (!cancelled) {
          setOptions(value ? [value] : []);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [inputValue, value]);

  const mergedOptions = useMemo(() => {
    if (!value) return options;
    if (options.some((option) => option.id === value.id)) return options;
    return [value, ...options];
  }, [options, value]);

  return (
    <Autocomplete
      value={value}
      options={mergedOptions}
      loading={loading}
      disabled={disabled}
      filterOptions={(x) => x}
      getOptionLabel={airportLabel}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      onChange={(_, next) => onChange(next)}
      inputValue={inputValue}
      onInputChange={(_, next) => setInputValue(next)}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          required={required}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {loading ? <CircularProgress color="inherit" size={18} /> : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
      sx={sx}
    />
  );
}
