import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export function LiveHeaderClock() {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const timeText = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  const dateText = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(now);

  return (
    <div
      aria-label="Current local time"
      className="hidden sm:flex items-center gap-2 rounded-full border border-[#e3e8ef] bg-white px-3.5 py-1.5 text-[12.5px] text-[#3c4043] whitespace-nowrap shrink-0"
    >
      <Clock className="h-3.5 w-3.5 shrink-0 text-[#0b57d0]" aria-hidden="true" />
      <span className="font-mono font-medium text-[#1f1f1f] tabular-nums">{timeText}</span>
      <span className="hidden xl:inline text-[#9aa0a6]" aria-hidden="true">
        ·
      </span>
      <span className="hidden xl:inline text-[#5f6368]">{dateText}</span>
    </div>
  );
}
