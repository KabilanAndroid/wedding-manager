import { useId, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label: string;
  name: string;
  /** Short glyph shown inside the input, e.g. '@'. */
  prefix?: string;
}

export function TextField({ label, prefix, className = '', type, ...input }: TextFieldProps) {
  const id = useId();
  const isPassword = type === 'password';
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-xs font-semibold text-ink">
        {label}
      </label>
      <div className="flex h-12.5 items-center rounded-xl border border-line bg-white/70 transition focus-within:border-gold-400 focus-within:bg-white focus-within:ring-3 focus-within:ring-gold-400/25">
        {prefix && (
          <span className="w-11 shrink-0 text-center text-xs font-semibold text-muted" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type={isPassword && showPassword ? 'text' : type}
          className={`size-full min-w-0 bg-transparent text-[15px] text-ink placeholder:text-muted/80 focus:outline-none ${isPassword ? 'pr-1' : 'pr-4'} ${prefix ? '' : 'pl-4'} ${className}`}
          {...input}
        />
        {/* Eye button: show / hide the password */}
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((show) => !show)}
            className="grid size-11 shrink-0 cursor-pointer place-items-center text-muted transition hover:text-marigold-700"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        )}
      </div>
    </div>
  );
}
