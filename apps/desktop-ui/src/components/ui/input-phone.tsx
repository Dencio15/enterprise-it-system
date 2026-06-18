import { forwardRef, useCallback, useMemo } from 'react';
import * as RPNInput from 'react-phone-number-input';
import { Check, ChevronsUpDown } from 'lucide-react';
import type { ComponentProps, ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';

type InputPhoneProps = Omit<ComponentPropsWithoutRef<'input'>, 'onChange' | 'value'> &
  Omit<RPNInput.Props<typeof RPNInput.default>, 'onChange'> & {
    onChange?: (value: RPNInput.Value) => void;
  };

export function InputPhone({ className, onChange, ...props }: InputPhoneProps) {
  return (
    <RPNInput.default
      data-slot="input-phone"
      className={cn('flex w-full', className)}
      flagComponent={FlagComponent}
      countrySelectComponent={CountrySelect}
      inputComponent={InputComponent}
      defaultCountry="PH"
      onChange={(value) => onChange?.(value as RPNInput.Value)}
      {...props}
    />
  );
}

const InputComponent = forwardRef<HTMLInputElement, ComponentProps<'input'>>(
  function InputComponent({ className, ...props }, ref) {
    return <Input ref={ref} className={cn('rounded-e-md rounded-s-none', className)} {...props} />;
  }
);

interface CountrySelectProps {
  disabled?: boolean;
  value: RPNInput.Country;
  onChange: (value: RPNInput.Country) => void;
  options: { label: string; value: RPNInput.Country }[];
}

function CountrySelect({ disabled, value, onChange, options }: CountrySelectProps) {
  const handleSelect = useCallback((country: RPNInput.Country) => onChange(country), [onChange]);

  const items = useMemo(
    () =>
      options.map((opt) => (
        <CommandItem
          key={opt.value || 'ZZ'}
          className="flex gap-2 w-full"
          onSelect={() => handleSelect(opt.value)}
        >
          <FlagComponent country={opt.value} countryName={opt.label} />
          <span className="flex-1 text-sm">{opt.label}</span>
          {opt.value && (
            <span className="text-foreground/50 text-sm">
              +{RPNInput.getCountryCallingCode(opt.value)}
            </span>
          )}
          <Check className={cn('ms-auto size-4', opt.value === value ? 'opacity-100' : 'opacity-0')} />
        </CommandItem>
      )),
    [options, handleSelect, value],
  );

  return (
    <Popover modal={false}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="flex gap-1 rounded-e-none rounded-s-lg px-3"
          disabled={disabled}
        >
          <FlagComponent country={value} countryName={value} />
          <ChevronsUpDown className={cn('-me-2 size-4', disabled ? 'hidden' : 'opacity-50')} aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search country…" />
          <CommandList>
            <CommandEmpty>No country found.</CommandEmpty>
            <ScrollArea className="h-[300px]">
              <CommandGroup>{items}</CommandGroup>
            </ScrollArea>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function FlagComponent({ country, countryName }: RPNInput.FlagProps) {
  return (
    <div className="relative h-4 w-6 bg-foreground/20 rounded-sm overflow-hidden">
      {country && (
        <img
          src={`https://purecatamphetamine.github.io/country-flag-icons/3x2/${country}.svg`}
          alt={countryName}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}
