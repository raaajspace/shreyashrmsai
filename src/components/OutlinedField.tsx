import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';

interface OutlinedFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  value: string;
  error?: string;
  trailing?: ReactNode;
  inputRef?: Ref<HTMLInputElement>;
}

export function OutlinedField({
  label,
  value,
  error,
  trailing,
  inputRef,
  onFocus,
  onBlur,
  className = '',
  type = 'text',
  ...props
}: OutlinedFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const [focused, setFocused] = useState(false);

  const isFloated = focused || value.length > 0;
  const hasError = Boolean(error);

  const borderColorClass = hasError
    ? focused
      ? 'border-[#b3261e] ring-1 ring-[#b3261e]'
      : 'border-[#b3261e]'
    : focused
      ? 'border-[#0b57d0] ring-1 ring-[#0b57d0]'
      : 'border-[#747775]/75 hover:border-[#1f1f1f]';

  const labelColorClass = hasError
    ? 'text-[#b3261e]'
    : focused
      ? 'text-[#0b57d0]'
      : 'text-[#444746]';

  return (
    <div className="w-full">
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type={type}
          value={value}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={`peer h-14 w-full rounded-[6px] border bg-white px-4 text-[15px] text-[#1f1f1f] outline-none transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.2,0,0,1)] ${trailing ? 'pr-12' : 'pr-4'} ${borderColorClass} ${className}`}
          {...props}
        />

        <motion.label
          htmlFor={id}
          initial={false}
          animate={{
            y: isFloated ? -27 : 0,
            x: isFloated ? -2 : 0,
            scale: isFloated ? 0.8 : 1,
          }}
          transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          className={`pointer-events-none absolute left-3.5 top-1/2 origin-left -translate-y-1/2 select-none bg-white px-1 text-[15px] font-normal leading-none transition-colors duration-150 ${labelColorClass}`}
        >
          {label}
        </motion.label>

        {trailing && (
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
            {trailing}
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {hasError && (
          <motion.p
            id={errorId}
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="mt-1.5 flex items-center gap-1.5 pl-1 text-[12px] font-medium text-[#b3261e]"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
