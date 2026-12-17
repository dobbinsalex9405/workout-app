const PATHS: Record<string, string> = {
  swap:'M3 7h17m-4-4 4 4-4 4M21 17H4l4 4m-4-4 4-4',
  gear: "M9.6 4.4 10.2 2h3.6l.6 2.4 2.1.9 2.1-1.3 2.5 2.6-1.2 2.1.8 2 2.3.5v3.4l-2.3.6-.9 2 1.3 2-2.5 2.4-2.1-1.2-2.1.8-.6 1.9h-3.6l-.6-1.9-2.1-.8-2.1 1.2-2.5-2.4 1.3-2-.9-2-2.3-.6v-3.4l2.3-.5.8-2-1.2-2.1L5.4 4l2.1 1.3z M15.5 12.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0",
  brush: "M9.1 14.9c-1.7-1.7-4-1.1-4.9.7C3.5 17.2 4.4 19 2 21c3.9.8 7.6-.2 8.1-3.5.1-1-.3-1.9-1-2.6ZM8.7 14 19 2.9c1.6-1.6 3.6.5 2.1 2.2L10 16M14 9l2 2",
  cube:"m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10",
  plane:"m12 3 10 5.7L12 14 2 8.7zM2 13l10 5.5L22 13M2 17l10 5.5L22 17",
  undo:"M8 4l-6 6 6 6M2 10h12a7 7 0 0 1 7 7v2",
  erase:"m3 12 10-10a2 2 0 0 1 2.8 0l6 6a2 2 0 0 1 0 2.8L12 21H8l-5-5a2.8 2.8 0 0 1 0-4ZM7.5 8 17 17M11 21h11",
  expand:"M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5",
  reset:"M4 11a8 8 0 1 1 2 7M4 4v7h7",
  minus:"M5 12h14",
  spin:"M8 10l3 3-3 3M11 13C5 13 2 12 2 9s4-5 10-5 10 2 10 5c0 2-2 3-4 4M12 4v4M12 17v4",
  pulse:"M2 12h5l3-9 4 18 3-9h5",
  bars:"M4 20v-6m5 6V9m6 11V4m5 16V7",
  clock:"M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9M12 7v5l3 2",
  workout: 'M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11',
  plans: 'M9 3.5h6v3H9zM8 5H5.5v15.5h13V5H16M8.5 11h7M8.5 14.5h7M8.5 18h4',
  progress: 'M3.5 20.5h17M5.5 16l4-5 3.5 3 5.5-7.5M15 6.5h3.5V10',
  body: 'M9 3a3 3 0 1 0 6 0M9 3l-6 3 1 6 3.5.5 1 8.5h7l1-8.5L20 12l1-6-6-3M7.5 12.5l-.7-4m9.7 4 .7-4M8 11l4 1 4-1M12 12v4',
  history: 'M4 5.5h16v15H4zM4 10h16M8.5 3v5M15.5 3v5M8 14h2M12 14h2M16 14h0M8 17.5h2M12 17.5h2',
  settings:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  play: 'M8 5.5v13l10.5-6.5z',
  flame: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5.5.8 1.5 1.5 2 2.5 2.5C11 8 11 5.5 12 3z',
  alert: 'M12 4l9 16H3zM12 10v4.5M12 17.5v.1',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.7 4.8M16 6h3.5c0 3-1.5 4.5-3.7 4.8M12 13v4M8.5 20.5h7M9.5 17h5',
  repeat: 'M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  download: 'M12 4v11M7 10.5l5 5 5-5M5 19.5h14',
  cloud: 'M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.4 4.6 4.6 0 0 0 7 18.5z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5.5M12 7.8v.1',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  route: 'M6 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16',
  run: 'M15.5 2.8a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM6 10.5l3.5-2.5h4l2.5 3.5 3 1M13.5 8l-2.5 5.5 3.5 2.5-1 5.5M11 13.5l-2 3.5H4.5',
  book:'M4.5 5.5A2 2 0 0 1 6.5 3.5H19v14H6.5a2 2 0 0 0-2 2zM4.5 19.5a2 2 0 0 0 2 2H19',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, className, filled }: { name: IconName; size?: number; className?: string; filled?: boolean }) {
  return (
    <svg className={`icon-svg ${className ?? ''}`} width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
