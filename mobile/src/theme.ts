// Same palette as the website (founder/brand.md, v3): white + light gold, calm and certain.
// Gold is rare (actions, progress, highlights); verdicts keep their own colours as light tinted cards.
// Every text/background pair here was checked against WCAG AA (lowest 4.51:1).
export const C = {
  bg: "#FBF9F6",
  card: "#FFFFFF",
  ink: "#1C1917",
  muted: "#57534E",
  line: "#EDE7DE",
  gold50: "#FFFAEF",
  gold100: "#FDF1D8",
  gold300: "#F2CF8A",
  gold500: "#D9A441",
  gold700: "#8A5A0B",
  coral100: "#FDE6DC",
  heroDim: "#6B4A2A",
  ok: "#15803D", okBg: "#ECFDF3",
  warn: "#B45309", warnBg: "#FEF3C7",
  hold: "#1E3A8A", holdBg: "#EEF2FF",
  bad: "#B91C1C", badBg: "#FEF2F2",
  // legacy names used by older screens
  accent: "#1C1917",
  accentDark: "#8A5A0B",
  accentSoft: "#FDF1D8",
  stop: "#B91C1C",
  allow: "#15803D",
};

export const HERO = [C.gold50, C.gold100, "#FCE3CF", C.coral100] as const; // light gold → soft coral

export const DECISION = {
  ALLOW: { fg: C.ok, bg: C.okBg, icon: "check" },
  NUDGE: { fg: C.warn, bg: C.warnBg, icon: "alert" },
  HOLD: { fg: C.hold, bg: C.holdBg, icon: "hand" },
  ADVISE_STOP: { fg: C.bad, bg: C.badBg, icon: "stop" },
} as const;

// Picture cards: one SVG icon family, never emoji.
export const PICTURE_ICON: Record<string, string> = {
  kirana: "cart", medical: "pill", vegetables: "leaf", son: "person", daughter: "person", new: "plus",
};

export const FONT = { display: "Newsreader_500Medium", displayBold: "Newsreader_600SemiBold" };
export const R = 22; // corner radius
