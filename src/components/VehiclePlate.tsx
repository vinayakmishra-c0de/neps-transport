import React from 'react';

interface VehiclePlateProps {
  number: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<VehiclePlateProps['size']>, string> = {
  sm: 'px-2 py-0.5 text-[11px] tracking-[0.04em]',
  md: 'px-2.5 py-1 text-xs tracking-[0.06em]',
  lg: 'px-3 py-1 text-sm tracking-[0.06em]',
};

/**
 * Pure visual badge styled like an Indian commercial school bus registration plate:
 * School Bus Yellow (#FDEE00) fill, 1.5px Asphalt Charcoal (#18181B) border, JetBrains Mono bold uppercase.
 */
export function VehiclePlate({ number, size = 'md', className = '' }: VehiclePlateProps) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md bg-[#FDEE00] border-[1.5px] border-[#18181B] font-mono font-bold uppercase text-[#18181B] leading-none whitespace-nowrap tabular-nums select-all ${SIZE_CLASSES[size]} ${className}`}
    >
      {number}
    </span>
  );
}
