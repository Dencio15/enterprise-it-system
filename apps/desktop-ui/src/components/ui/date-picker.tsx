import { useState } from 'react';
import { format, parse, isValid } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';

interface DatePickerProps {
  value?: string;              // YYYY-MM-DD string
  onValueChange?: (value: string | undefined) => void;
  placeholder?: string;
  className?: string;
  'aria-invalid'?: boolean;
  captionLayout?: ComponentProps<typeof Calendar>['captionLayout'];
  startMonth?: Date;
  endMonth?: Date;
  disabled?: ComponentProps<typeof Calendar>['disabled'];
}

export function DatePicker({
  value,
  onValueChange,
  placeholder = 'Pick a date',
  className,
  'aria-invalid': ariaInvalid,
  captionLayout,
  startMonth,
  endMonth,
  disabled,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = value ? parse(value, 'yyyy-MM-dd', new Date()) : undefined;
  const validSelected = selected && isValid(selected) ? selected : undefined;
  const today = new Date();
  const defaultMonth =
    validSelected ??
    (endMonth && today > endMonth ? endMonth : undefined) ??
    (startMonth && today < startMonth ? startMonth : undefined);

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen} modal>
      <PopoverPrimitive.Trigger asChild>
        <Button
          variant="outline"
          aria-invalid={ariaInvalid}
          className={cn(
            'w-full px-3 text-start font-normal',
            !validSelected && 'text-muted-foreground',
            ariaInvalid && 'border-destructive ring-3 ring-destructive/20',
            className,
          )}
        >
          {validSelected ? (
            <span>{format(validSelected, 'MMM dd, yyyy')}</span>
          ) : (
            <span>{placeholder}</span>
          )}
          <CalendarIcon className="ms-auto h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={4}
          className={cn(
            'z-[60] w-auto rounded-md border bg-popover p-0 text-popover-foreground shadow-md outline-none',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
            'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
            'data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2',
          )}
        >
          <Calendar
            mode="single"
            selected={validSelected}
            defaultMonth={defaultMonth}
            onSelect={(date) => {
              onValueChange?.(date ? format(date, 'yyyy-MM-dd') : undefined);
              if (date) setOpen(false);
            }}
            captionLayout={captionLayout}
            startMonth={startMonth}
            endMonth={endMonth}
            disabled={disabled}
          />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
