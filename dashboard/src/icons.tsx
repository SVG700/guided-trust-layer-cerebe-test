// Thin line icons (1.5px stroke) to match the reference's quiet, monochrome look.
const P: Record<string, string> = {
  home: "M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  shield: "M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6z M9 12l2 2 4-4",
  chart: "M5 20V11 M10 20V5 M15 20v-7 M20 20V8",
  receipt: "M6 3h12v18l-2.5-1.5L13 21l-2.5-1.5L8 21l-2-1.5z M9 8h6 M9 12h6 M9 16h4",
  store: "M4 9l1.5-5h13L20 9 M4 9h16v11H4z M4 9c0 1.7 1.3 3 3 3s3-1.3 3-3 M10 9c0 1.7 1.3 3 3 3s3-1.3 3-3 M16 9c0 1.7 1.3 3 3 3",
  play: "M8 5v14l11-7z",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4",
  panel: "M4 5h16v14H4z M9 5v14",
  pause: "M9 6v12 M15 6v12",
  sliders: "M4 7h10 M18 7h2 M4 17h4 M12 17h8 M16 5v4 M10 15v4",
  list: "M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01",
  qr: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2v2h-2z M18 18h2v2h-2z M14 18h2 M18 14h2",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6 M16 4.5a3.5 3.5 0 0 1 0 6.5 M21 20c0-2.6-1.6-4.9-4-5.7",
  plus: "M12 5v14 M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7",
  back: "M9 7 4 12l5 5 M4 12h11a5 5 0 0 1 0 10h-2",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z M10 20a2 2 0 0 0 4 0",
  chat: "M4 5h16v11H9l-5 4z",
  arrow: "M7 17 17 7 M9 7h8v8",
  down: "M6 9l6 6 6-6",
  verify: "M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6z",
  wifi: "M5 9.5a10 10 0 0 1 14 0 M7.5 12.5a6 6 0 0 1 9 0 M10 15.5a2.5 2.5 0 0 1 4 0",
  speaker: "M4 9h4l5-4v14l-5-4H4z M16.5 8.5a5 5 0 0 1 0 7 M19 6a8.5 8.5 0 0 1 0 12",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M5.5 11a6.5 6.5 0 0 0 13 0 M12 17.5V21 M9 21h6",
  alert: "M12 3 2.5 20h19z M12 10v4.5 M12 17.5h.01",
  hand: "M8 11V5.5a1.5 1.5 0 0 1 3 0V11 M11 10V4.5a1.5 1.5 0 0 1 3 0V10 M14 10.5V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6.5 7-3 0-4.5-1.5-6-4l-1.8-3a1.5 1.5 0 0 1 2.5-1.7L8 14",
  stop: "M8 3h8l5 5v8l-5 5H8l-5-5V8z M8.5 12h7",
  close: "M6 6l12 12 M18 6 6 18",
  cart: "M3 4h2.5l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2 M9.5 20.5h.01 M17.5 20.5h.01",
  pill: "M10.5 3.5a5 5 0 0 1 7.1 7.1l-7 7a5 5 0 0 1-7.1-7.1z M7 7l7 7",
  leaf: "M5 19c0-8 5-14 15-15-1 10-7 15-15 15z M5 19c3-4 6-7 10-10",
  person: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8",
  phone: "M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z M11 18.5h2",
  book: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z",
  swap: "M4 8h13l-3-3 M20 16H7l3 3",
  ban: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M5.6 5.6l12.8 12.8",
  gift: "M4 10h16v10H4z M3 7h18v3H3z M12 7v13 M12 7c-2-4-6-3-6-1s4 1 6 1c2 0 6 1 6-1s-4-3-6 1",
  rupee: "M7 4h10 M7 8.5h10 M7 4h3a4.5 4.5 0 0 1 0 9H7l8 7",
  type: "M5 6V4h14v2 M12 4v16 M9 20h6",
  pin: "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2",
  up: "M12 19V5 M6 11l6-6 6 6",
  downArrow: "M12 5v14 M6 13l6 6 6-6",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6 M16 4.5a3.5 3.5 0 0 1 0 6.5 M21 20c0-2.6-1.6-4.9-4-5.7",
};

export function Icon({ name, size = 16, className }: { name: keyof typeof P | string; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] ?? ""} />
    </svg>
  );
}
