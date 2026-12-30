import { useState } from 'react';
import type { Employee } from '../types/employee';
import { getFullName, getInitials } from '../utils/hrms';

interface AvatarDPProps {
  employee: Pick<Employee, 'firstName' | 'lastName' | 'dpDataUrl' | 'dpColor'>;
  className?: string;
  textClassName?: string;
  rounded?: string;
}

export function AvatarDP({
  employee,
  className = 'h-12 w-12',
  textClassName = 'text-[15px]',
  rounded = 'rounded-2xl',
}: AvatarDPProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (employee.dpDataUrl && !imgFailed) {
    return (
      <img
        src={employee.dpDataUrl}
        loading="lazy" decoding="async"
        alt={getFullName(employee)}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} ${rounded} object-cover object-top bg-[#f0f4f9] select-none`}
      />
    );
  }

  const initials = getInitials(employee);

  return (
    <div
      style={{
        backgroundColor: employee.dpColor,
        backgroundImage:
          'radial-gradient(circle at 25% 20%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 60%)',
      }}
      className={`${className} ${rounded} flex shrink-0 select-none items-center justify-center font-display font-semibold tracking-tight text-white`}
      aria-label={getFullName(employee)}
    >
      <span className={textClassName}>{initials}</span>
    </div>
  );
}
