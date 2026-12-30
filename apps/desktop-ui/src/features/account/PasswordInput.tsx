import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';

type Props = Omit<ComponentProps<'input'>, 'type' | 'value' | 'onChange'> & { value: string; onChange: (value: string) => void };

/** A password field with an eye button to read what was typed. */
export function PasswordInput({ value, onChange, ...props }: Props) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} className="pr-10" />
      <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown((v) => !v)}
        className="absolute inset-y-0 right-0 flex items-center px-3 rounded-r-lg outline-none text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        {shown ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </div>
  );
}
