import { Building2 } from 'lucide-react';

interface LogoProps {
  className?: string;
}

export function Logo({ className }: LogoProps) {
  return (
    <div className={`flex items-center gap-2 text-primary ${className}`}>
      <Building2 size={28} strokeWidth={2.5} />
      <h1 className="text-2xl font-semibold tracking-tight">
        Werfkalender
      </h1>
    </div>
  );
}
