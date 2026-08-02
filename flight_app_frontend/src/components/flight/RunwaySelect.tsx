import { FormControl, InputLabel, MenuItem, Select } from '@mui/material';
import type { BackendRunway } from '../../utils/api';

function runwayLabel(runway: BackendRunway): string {
  const idents = [runway.le_ident, runway.he_ident].filter(Boolean).join('/');
  const surface = runway.surface ? ` · ${runway.surface}` : '';
  const length = runway.length ? ` · ${runway.length}m` : '';
  return `${idents || `Runway #${runway.id}`}${length}${surface}`;
}

interface RunwaySelectProps {
  label: string;
  runways: BackendRunway[] | undefined;
  value: number | null;
  onChange: (runwayId: number | null) => void;
  disabled?: boolean;
  sx?: object;
}

export default function RunwaySelect({
  label,
  runways,
  value,
  onChange,
  disabled = false,
  sx,
}: RunwaySelectProps) {
  const options = runways ?? [];
  const isDisabled = disabled || options.length === 0;

  return (
    <FormControl fullWidth disabled={isDisabled} sx={sx}>
      <InputLabel id={`${label}-label`}>{label}</InputLabel>
      <Select
        labelId={`${label}-label`}
        label={label}
        value={value === null ? '' : String(value)}
        onChange={(e) => {
          const next = e.target.value;
          onChange(next === '' ? null : Number(next));
        }}
      >
        <MenuItem value="">
          <em>None</em>
        </MenuItem>
        {options.map((runway) => (
          <MenuItem key={runway.id} value={String(runway.id)}>
            {runwayLabel(runway)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
