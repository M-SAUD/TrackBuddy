type Expression = "welcome" | "curious" | "cheerful";

const faces = {
  welcome: { eyes: "M31 44v2m16-2v2", mouth: "M34 53q5 6 11-1" },
  curious: { eyes: "M32 44v2m15-5v2", mouth: "M37 54q4 1 7-2" },
  cheerful: { eyes: "M27 46q4-6 8 0m8 0q4-6 8 0", mouth: "M34 52q5 11 13 0Z" },
} satisfies Record<Expression, { eyes: string; mouth: string }>;

export function Buddy({ expression = "welcome", accessory }: { expression?: Expression; accessory?: import("./Progress").Accessory }) {
  const { eyes, mouth } = faces[expression];
  return (
    <svg className="buddy" data-expression={expression} viewBox="0 0 96 84" aria-hidden="true" focusable="false">
      <g stroke="#183e37" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
        {/* Folded back, with a single card peeking out of the pocket. */}
        <path d="M11 36v-8q0-7 8-9l45-10q8-2 9 6l2 18Z" fill="#6da894" />
        <rect x="27" y="15" width="45" height="24" rx="4" transform="rotate(-7 49 27)" fill="#f5d69c" />
        <path d="M35 21l14-2" fill="none" />
        <path d="M11 28q3 3 10 2l51-5q10-1 10 9v29q0 9-10 10l-49 2q-12 0-12-12Z" fill="#30665a" />
        <path d="M71 40h12q3 0 3 4v9q0 3-4 3H71a8 8 0 0 1 0-16Z" fill="#acd3ba" />
        <circle cx="72" cy="48" r="2" fill="#183e37" stroke="none" />
      </g>
      <g stroke="#fff7df" strokeLinecap="round" strokeLinejoin="round">
        <path d={eyes} strokeWidth="4" fill="none" />
        <path d={mouth} strokeWidth="2.8" fill={expression === "cheerful" ? "#fff7df" : "none"} />
      </g>
      <g stroke="#29243c" strokeWidth="2.2" strokeLinejoin="round">
        {accessory === 'Visor' && <path fill="#bca9f2" d="M18 30q20-19 44-6l3 8-49 5-9-3Z"/>}
        {accessory === 'Glasses' && <g fill="none" stroke="#ffdb86"><circle cx="30" cy="44" r="8"/><circle cx="49" cy="44" r="8"/><path d="M38 44h3m-19 0h-5m40 0h6"/></g>}
        {accessory === 'Bow tie' && <path fill="#f59dac" d="M40 70l-12-6v15l12-6 12 6V64Z"/>}
      </g>
    </svg>
  );
}
