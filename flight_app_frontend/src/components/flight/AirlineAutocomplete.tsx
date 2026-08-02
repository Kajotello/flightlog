import { useEffect, useMemo, useState } from 'react';
import { Autocomplete, CircularProgress, TextField } from '@mui/material';
import { searchAirlines, type BackendAirline } from '../../utils/api';

function airlineLabel(airline: BackendAirline): string {
  const code = airline.iata_code || airline.icao_code || String(airline.id);
  const name = airline.common_name || airline.full_name;
  return `${code} — ${name}`;
}

interface AirlineAutocompleteProps {
  label?: string;
  value: BackendAirline | null;
  onChange: (airline: BackendAirline | null) => void;
  required?: boolean;
  disabled?: boolean;
  sx?: object;
}

export default function AirlineAutocomplete({
  label = 'Airline',
  value,
  onChange,
  required = false,
  disabled = false,
  sx,
}: AirlineAutocompleteProps) {
  const [inputValue, setInputValue] = useState('');
  const [options, setOptions] = useState<BackendAirline[]>([]);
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
        const results = await searchAirlines(term);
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
      getOptionLabel={airlineLabel}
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
