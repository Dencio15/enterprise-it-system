import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface Props {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (readonly [value: string, text: string])[];
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}

// The select underneath does not allow an empty value
const NONE = '__none';

/** A choice from a list in the look of the app. A browser <select> opens a list we cannot style. */
export function Dropdown({ id, label, value, onChange, options, disabled, autoFocus, className }: Props) {
  return (
    <Select value={value || NONE} onValueChange={(v) => onChange(v === NONE ? '' : v)} disabled={disabled}>
      <SelectTrigger id={id} autoFocus={autoFocus} aria-label={label} className={cn('w-full min-w-0', className)}><SelectValue /></SelectTrigger>
      <SelectContent position="popper" className="max-h-64 ring-foreground/20">
        {options.map(([v, text]) => <SelectItem key={v} value={v || NONE} className="py-1.5">{text}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
