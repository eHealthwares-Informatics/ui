type IllustrationProps = {
  className?: string;
};

function Dots({
  x,
  y,
  rows = 4,
  cols = 5,
}: {
  x: number;
  y: number;
  rows?: number;
  cols?: number;
}) {
  const dots = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      dots.push(
        <circle
          key={`${row}-${col}`}
          cx={x + col * 10}
          cy={y + row * 10}
          r="2"
          fill="#9ad8ce"
          opacity="0.65"
        />
      );
    }
  }
  return <g>{dots}</g>;
}

export function AccountIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 360 300" aria-hidden="true">
      <defs>
        <linearGradient id="acc-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#eefaf7" />
          <stop offset="100%" stopColor="#d9f2ed" />
        </linearGradient>
        <linearGradient id="acc-coat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#eef4f8" />
        </linearGradient>
      </defs>

      <circle cx="58" cy="52" r="44" fill="#d8f1ec" opacity="0.85" />
      <circle cx="318" cy="252" r="58" fill="#e6f7f3" opacity="0.9" />
      <Dots x={24} y={150} rows={3} cols={4} />
      <path
        d="M292 32c18 6 34 20 40 38"
        fill="none"
        stroke="#c9e9e2"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Clinician figure */}
      <g>
        <path
          d="M106 282c2-58 14-98 34-116 12-11 32-17 46-17s34 6 46 17c20 18 32 58 34 116Z"
          fill="url(#acc-coat)"
          stroke="#dbe8ee"
          strokeWidth="2"
        />
        <path d="M158 150h56l-8 132h-40Z" fill="#2fb8aa" />
        <path d="M158 150h56l-3 38c-15 8-35 8-50 0Z" fill="#3cc7b7" />
        <path
          d="M186 200c-1-25 11-46 8-66-2-14-13-25-18-41l9-1c8 13 15 24 24 31 9-7 16-18 24-31l9 1c-5 16-16 27-18 41-3 20 9 41 8 66Z"
          fill="#f4b08f"
          stroke="#e59674"
          strokeWidth="1.5"
        />
        <path
          d="M168 92c2-26 22-42 46-42 25 0 44 18 44 44 0 9-2 18-6 24-4-17-16-28-38-28-23 0-36 10-40 29-4-7-6-17-6-27Z"
          fill="#132a44"
        />
        <path
          d="M144 154c12-10 27-16 42-16s30 6 42 16l-6 22c-10-8-23-13-36-13s-26 5-36 13Z"
          fill="#ffffff"
          stroke="#d5e4ea"
          strokeWidth="2"
        />
        <path d="M186 138v28" stroke="#d7e6ec" strokeWidth="2" strokeLinecap="round" />
        {/* Stethoscope */}
        <path
          d="M164 156c0 28 10 45 24 45s24-17 24-45"
          fill="none"
          stroke="#1c8f86"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="212" cy="202" r="8" fill="#ffffff" stroke="#1c8f86" strokeWidth="4" />
        <path d="M186 242v46" stroke="#e3edf2" strokeWidth="2" />
      </g>

      {/* Profile card */}
      <g>
        <rect
          x="190"
          y="56"
          width="158"
          height="214"
          rx="20"
          fill="#ffffff"
          stroke="#dcebe8"
          strokeWidth="2"
        />
        <rect x="190" y="56" width="158" height="214" rx="20" fill="none" opacity="0.4" />
        <circle cx="269" cy="106" r="35" fill="#e5f6f2" stroke="#bfe7df" strokeWidth="2" />
        <circle cx="269" cy="98" r="13" fill="#7fd3c6" />
        <path d="M246 132c2-13 11-22 23-22s21 9 23 22Z" fill="#7fd3c6" />
        {/* Info rows */}
        <g>
          <circle cx="222" cy="170" r="13" fill="#eaf8f5" />
          <circle cx="222" cy="166" r="4" fill="#2aa99c" />
          <path d="M215 177c1-5 4-8 7-8s6 3 7 8Z" fill="#2aa99c" />
          <rect x="244" y="166" width="76" height="8" rx="4" fill="#e3f1ed" />
          <path d="M199 188h142" stroke="#eef4f2" />
          <circle cx="222" cy="207" r="13" fill="#eaf8f5" />
          <path d="M218 201c8 0 8 10 0 12l-3-4Z" fill="#2aa99c" />
          <rect x="244" y="203" width="76" height="8" rx="4" fill="#e3f1ed" />
          <path d="M199 225h142" stroke="#eef4f2" />
          <circle cx="222" cy="243" r="13" fill="#eaf8f5" />
          <rect x="215" y="239" width="14" height="10" rx="2" fill="#2aa99c" />
          <path d="m214 240 8 6 8-6" fill="none" stroke="#eaf8f5" strokeWidth="1.5" />
        </g>
      </g>
    </svg>
  );
}

export function CertificateIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 360 300" aria-hidden="true">
      <defs>
        <linearGradient id="cert-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f3fbf9" />
          <stop offset="100%" stopColor="#def4ef" />
        </linearGradient>
        <linearGradient id="cert-ribbon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2fb8aa" />
          <stop offset="100%" stopColor="#1c8f86" />
        </linearGradient>
      </defs>

      <circle cx="46" cy="64" r="50" fill="#e5f7f3" />
      <circle cx="320" cy="238" r="56" fill="#d9f1ec" opacity="0.8" />
      <Dots x={18} y={232} rows={3} cols={4} />
      <path d="M42 122h18M51 113v18" stroke="#9dd9cf" strokeWidth="4" strokeLinecap="round" />
      <path d="M304 108h16M312 100v16" stroke="#9dd9cf" strokeWidth="4" strokeLinecap="round" />

      <g>
        <path
          d="M68 44c20-8 40 8 60 0s40 8 60 0 40 8 60 0c16-6 30-2 38 2v204c-10-5-24-8-40-2-20 8-40-8-60 0s-40-8-60 0-40-8-60 0c-16 6-30 2-38-2V48c8-4 22-8 40-4Z"
          fill="#ffffff"
          stroke="#d6ece7"
          strokeWidth="2"
        />
        <path
          d="M68 44c20-8 40 8 60 0s40 8 60 0 40 8 60 0c16-6 30-2 38 2"
          fill="none"
          stroke="#8bd7cb"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M68 248c20-8 40 8 60 0s40 8 60 0 40 8 60 0c16-6 30-2 38 2"
          fill="none"
          stroke="#8bd7cb"
          strokeWidth="3"
          strokeLinecap="round"
        />

        <circle cx="116" cy="94" r="20" fill="#8ed8cc" />
        <rect x="146" y="82" width="126" height="12" rx="6" fill="#dcf1ed" />
        <rect x="146" y="102" width="94" height="10" rx="5" fill="#e9f6f3" />

        <path d="M106 132h148" stroke="#cfe9e4" strokeWidth="2" />
        <path
          d="M180 126h4M186 128h2M178 128h2"
          stroke="#8bd7cb"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Ribbon tails */}
        <path d="M154 176h18v58l-9-8-9 8Z" fill="#2aa99c" />
        <path d="M188 176h18v58l-9-8-9 8Z" fill="#2aa99c" />
        {/* Medal */}
        <circle cx="180" cy="166" r="34" fill="#1c8f86" opacity="0.22" />
        <circle cx="180" cy="161" r="30" fill="url(#cert-ribbon)" />
        <circle cx="180" cy="161" r="22" fill="#ffffff" opacity="0.16" />
        <circle cx="180" cy="161" r="18" fill="#ffffff" />
        <path d="M180 152v18M171 161h18" stroke="#2aa99c" strokeWidth="5" strokeLinecap="round" />

        <path d="M120 224h120" stroke="#dcefeb" strokeWidth="2" />
        <path d="M175 214h10M180 209v10" stroke="#a6ddd4" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function LocationIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 360 300" aria-hidden="true">
      <defs>
        <linearGradient id="loc-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f4fbfa" />
          <stop offset="100%" stopColor="#def3ee" />
        </linearGradient>
        <linearGradient id="loc-pin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#35c2b1" />
          <stop offset="100%" stopColor="#149b90" />
        </linearGradient>
        <linearGradient id="loc-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#69d3c5" />
          <stop offset="100%" stopColor="#20a99d" />
        </linearGradient>
      </defs>

      <circle cx="52" cy="54" r="44" fill="#e4f7f3" />
      <circle cx="322" cy="226" r="58" fill="#d7f0eb" opacity="0.85" />
      <Dots x={272} y={42} rows={3} cols={4} />

      {/* Location pin */}
      <g>
        <ellipse cx="180" cy="86" rx="40" ry="7" fill="#1c8f86" opacity="0.12" />
        <path
          d="M180 18c-24 0-43 19-43 43 0 31 43 68 43 68s43-37 43-68c0-24-19-43-43-43Z"
          fill="url(#loc-pin)"
        />
        <circle cx="180" cy="61" r="16" fill="#ffffff" />
      </g>

      {/* Building */}
      <g>
        <rect
          x="102"
          y="128"
          width="156"
          height="100"
          rx="10"
          fill="#ffffff"
          stroke="#dcebe8"
          strokeWidth="2"
        />
        <rect x="116" y="142" width="128" height="30" rx="8" fill="url(#loc-glass)" />
        <path
          d="M146 142v30M176 142v30M206 142v30"
          stroke="#ffffff"
          strokeWidth="2"
          opacity="0.5"
        />
        <rect
          x="124"
          y="184"
          width="62"
          height="44"
          rx="4"
          fill="#eef8f6"
          stroke="#bfe4dd"
          strokeWidth="2"
        />
        <rect x="132" y="192" width="46" height="30" rx="2" fill="url(#loc-glass)" />
        <path d="M155 192v30" stroke="#e8f8f5" strokeWidth="2" />
        <rect x="200" y="184" width="44" height="44" rx="4" fill="url(#loc-glass)" />
        <rect x="212" y="196" width="20" height="20" rx="4" fill="#ffffff" />
        <path d="M222 201v10M217 206h10" stroke="#2aa99c" strokeWidth="3" strokeLinecap="round" />
        <path d="M94 184h70" stroke="#2fb8aa" strokeWidth="7" strokeLinecap="round" />
        <rect
          x="136"
          y="114"
          width="88"
          height="16"
          rx="5"
          fill="#ffffff"
          stroke="#dcebe8"
          strokeWidth="2"
        />
      </g>

      {/* Ground + map */}
      <g>
        <path d="M34 250c50-28 96-28 146-10 50 18 108 22 152-6v66H34Z" fill="#dff4ef" />
        <path
          d="M32 268c68-18 116-8 164 8 42 14 90 14 132-2"
          fill="none"
          stroke="#ffffff"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M88 288c28-18 68-24 112-20s82 2 130-8"
          fill="none"
          stroke="#ffffff"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="276" cy="264" r="16" fill="#ffffff" stroke="#8bd7cb" strokeWidth="2" />
        <path d="M276 257v14M269 264h14" stroke="#2fb8aa" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function ScheduleIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 360 300" aria-hidden="true">
      <defs>
        <linearGradient id="sched-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f4fbfa" />
          <stop offset="100%" stopColor="#def3ee" />
        </linearGradient>
        <linearGradient id="sched-check" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3cc7b7" />
          <stop offset="100%" stopColor="#1fa095" />
        </linearGradient>
      </defs>

      <circle cx="52" cy="52" r="42" fill="#e7f7f4" />
      <circle cx="318" cy="252" r="54" fill="#d8f1ec" opacity="0.8" />
      <Dots x={24} y={30} rows={3} cols={4} />

      {/* Calendar */}
      <g>
        <rect
          x="46"
          y="62"
          width="238"
          height="180"
          rx="20"
          fill="#ffffff"
          stroke="#dbebe8"
          strokeWidth="2"
        />
        <circle cx="76" cy="92" r="13" fill="#f1f7f6" stroke="#cfe6e1" strokeWidth="2" />
        <path
          d="m71 92 3 3 6-6"
          fill="none"
          stroke="#2aa99c"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="254" cy="92" r="13" fill="#f1f7f6" stroke="#cfe6e1" strokeWidth="2" />
        <path
          d="m249 92 3 3 6-6"
          fill="none"
          stroke="#2aa99c"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <rect
          x="144"
          y="68"
          width="42"
          height="42"
          rx="8"
          fill="#eff8f6"
          stroke="#cfe6e1"
          strokeWidth="2"
        />
        <path d="M156 74v10M174 74v10" stroke="#2aa99c" strokeWidth="4" strokeLinecap="round" />
        <rect x="154" y="88" width="6" height="6" rx="1" fill="#63c8bb" />
        <rect x="166" y="88" width="6" height="6" rx="1" fill="#63c8bb" />
        <rect x="154" y="98" width="6" height="6" rx="1" fill="#63c8bb" />
        <rect x="166" y="98" width="6" height="6" rx="1" fill="#63c8bb" />
        <path d="M46 122h238" stroke="#e7f2f0" strokeWidth="2" />

        {[
          [70, 140, false],
          [118, 140, true],
          [166, 140, false],
          [214, 140, true],
          [70, 184, false],
          [118, 184, true],
          [166, 184, false],
          [214, 184, true],
        ].map(([x, y, checked], index) => (
          <g key={`${x}-${y}-${index}`}>
            <rect
              x={Number(x)}
              y={Number(y)}
              width="36"
              height="36"
              rx="9"
              fill={checked ? 'url(#sched-check)' : '#f0f5f4'}
            />
            {checked && (
              <path
                d={`m${Number(x) + 10} ${Number(y) + 19} 6 6 11-13`}
                fill="none"
                stroke="#ffffff"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>
        ))}
      </g>

      {/* Clock */}
      <g>
        <circle cx="256" cy="204" r="64" fill="#ffffff" opacity="0.55" />
        <circle cx="256" cy="204" r="58" fill="#ffffff" stroke="#cfe7e2" strokeWidth="3" />
        <circle cx="256" cy="204" r="46" fill="#f7fbfa" stroke="#e5f2ef" strokeWidth="2" />
        {Array.from({ length: 12 }, (_, index) => {
          const angle = (index * Math.PI) / 6;
          const outer = 52;
          const inner = index % 3 === 0 ? 45 : 48;
          return (
            <line
              key={index}
              x1={256 + Math.sin(angle) * inner}
              y1={204 - Math.cos(angle) * inner}
              x2={256 + Math.sin(angle) * outer}
              y2={204 - Math.cos(angle) * outer}
              stroke="#7ccfc2"
              strokeWidth={index % 3 === 0 ? 3 : 2}
              strokeLinecap="round"
            />
          );
        })}
        <path d="M256 204 226 228" stroke="#35c2b1" strokeWidth="6" strokeLinecap="round" />
        <path d="M256 204 286 166" stroke="#1c8f86" strokeWidth="5" strokeLinecap="round" />
        <circle cx="256" cy="204" r="6" fill="#1c8f86" />
      </g>
    </svg>
  );
}

export function PaymentIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 360 300" aria-hidden="true">
      <defs>
        <linearGradient id="pay-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f4fbfa" />
          <stop offset="100%" stopColor="#def3ee" />
        </linearGradient>
        <linearGradient id="pay-teal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2fb8aa" />
          <stop offset="100%" stopColor="#168e85" />
        </linearGradient>
      </defs>

      <circle cx="48" cy="56" r="42" fill="#e5f7f3" />
      <circle cx="316" cy="242" r="56" fill="#d9f2ed" opacity="0.85" />
      <Dots x={18} y={218} rows={3} cols={4} />

      <g>
        <rect
          x="88"
          y="24"
          width="194"
          height="252"
          rx="18"
          fill="#ffffff"
          stroke="#dcebe8"
          strokeWidth="2"
        />
        {/* Serrated top/bottom dots */}
        {Array.from({ length: 9 }, (_, index) => (
          <g key={index}>
            <circle cx={104 + index * 21} cy="24" r="4" fill="#e8f6f3" />
            <circle cx={104 + index * 21} cy="276" r="4" fill="#e8f6f3" />
          </g>
        ))}

        {/* Payout mark */}
        <g transform="translate(104 46)">
          <rect width="20" height="20" rx="5" fill="url(#pay-teal)" />
          <path d="M5 13h10M10 6v10" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <text
            x="26"
            y="15"
            fontFamily="Arial, Helvetica, sans-serif"
            fontSize="14"
            fontWeight="700"
            fill="#151515"
          >
            Bank Payout
          </text>
        </g>

        <text
          x="185"
          y="92"
          textAnchor="middle"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="24"
          fontWeight="700"
          fill="#168e85"
        >
          ₦15,000.00
        </text>
        <text
          x="185"
          y="112"
          textAnchor="middle"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="10"
          fill="#2b2b2b"
        >
          Payout Initiated
        </text>
        <text
          x="185"
          y="128"
          textAnchor="middle"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="8"
          fill="#9a9a9a"
        >
          Dec 23, 2026 10:47:29 PM
        </text>

        <path d="M104 142h162" stroke="#edf1f0" strokeDasharray="3 4" />
        <text x="104" y="160" fontFamily="Arial, Helvetica, sans-serif" fontSize="8" fill="#333">
          Recipient:
        </text>
        <text
          x="266"
          y="160"
          textAnchor="end"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="7.5"
          fontWeight="700"
          fill="#111"
        >
          CLINICIAN PAYOUT
        </text>
        <text x="104" y="184" fontFamily="Arial, Helvetica, sans-serif" fontSize="8" fill="#333">
          Sender:
        </text>
        <text
          x="266"
          y="184"
          textAnchor="end"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="8"
          fontWeight="700"
          fill="#111"
        >
          eHealthWares
        </text>
        <text
          x="266"
          y="196"
          textAnchor="end"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="7"
          fill="#999"
        >
          Access Bank | 012***789
        </text>
        <path d="M104 208h162" stroke="#edf1f0" strokeDasharray="3 4" />
        <text x="104" y="224" fontFamily="Arial, Helvetica, sans-serif" fontSize="7.5" fill="#999">
          Transaction Type
        </text>
        <text
          x="266"
          y="224"
          textAnchor="end"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="8"
          fill="#222"
        >
          Bank Transfer - NIP
        </text>
        <text x="104" y="240" fontFamily="Arial, Helvetica, sans-serif" fontSize="7.5" fill="#999">
          Transaction ID
        </text>
        <text
          x="266"
          y="240"
          textAnchor="end"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="8"
          fill="#222"
        >
          033fxr9r9b00
        </text>
        <text
          x="104"
          y="262"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="6.5"
          fill="#9a9a9a"
        >
          Secure payouts powered by eHealthWares
        </text>
      </g>
    </svg>
  );
}

export function ChannelsVerificationIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 360 300" aria-hidden="true">
      <defs>
        <linearGradient id="verify-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f4fbfa" />
          <stop offset="100%" stopColor="#def3ee" />
        </linearGradient>
        <linearGradient id="verify-shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2fb8aa" />
          <stop offset="100%" stopColor="#168e85" />
        </linearGradient>
      </defs>

      <circle cx="54" cy="52" r="44" fill="#e5f7f3" />
      <circle cx="314" cy="246" r="56" fill="#d8f1ec" opacity="0.85" />
      <Dots x={280} y={36} rows={3} cols={4} />

      {/* Channel cards */}
      <g>
        <rect
          x="42"
          y="72"
          width="104"
          height="58"
          rx="14"
          fill="#ffffff"
          stroke="#d7ebe7"
          strokeWidth="2"
        />
        <rect x="58" y="88" width="42" height="10" rx="5" fill="#dff2ee" />
        <rect x="58" y="104" width="70" height="8" rx="4" fill="#ebf6f4" />
        <circle cx="126" cy="118" r="8" fill="#2fb8aa" />
        <path
          d="m122 118 3 3 5-6"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      <g>
        <rect
          x="214"
          y="58"
          width="104"
          height="58"
          rx="14"
          fill="#ffffff"
          stroke="#d7ebe7"
          strokeWidth="2"
        />
        <rect x="230" y="74" width="54" height="10" rx="5" fill="#dff2ee" />
        <rect x="230" y="90" width="66" height="8" rx="4" fill="#ebf6f4" />
        <circle cx="298" cy="104" r="8" fill="#2fb8aa" />
        <path
          d="m294 104 3 3 5-6"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Shield */}
      <g>
        <path
          d="M180 94 240 118v62c0 46-30 76-60 92-30-16-60-46-60-92v-62Z"
          fill="url(#verify-shield)"
        />
        <path
          d="M180 112 224 130v50c0 34-21 56-44 69-23-13-44-35-44-69v-50Z"
          fill="#ffffff"
          opacity="0.16"
        />
        <path
          d="m154 184 18 18 34-40"
          fill="none"
          stroke="#ffffff"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Small status cards */}
      <g>
        <rect
          x="220"
          y="196"
          width="96"
          height="42"
          rx="12"
          fill="#ffffff"
          stroke="#d7ebe7"
          strokeWidth="2"
        />
        <circle cx="240" cy="217" r="10" fill="#e4f7f2" />
        <path
          d="m236 217 3 3 5-6"
          fill="none"
          stroke="#078b8b"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="258" y="210" width="42" height="7" rx="3.5" fill="#dff2ee" />
        <rect x="258" y="222" width="28" height="6" rx="3" fill="#ebf6f4" />
      </g>

      <g>
        <path d="M294 40v18M285 49h18" stroke="#7fd3c6" strokeWidth="4" strokeLinecap="round" />
        <path d="M46 230v14M39 237h14" stroke="#9dd9cf" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function EngagementIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 360 300" aria-hidden="true">
      <defs>
        <linearGradient id="eng-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f4fbfa" />
          <stop offset="100%" stopColor="#def3ee" />
        </linearGradient>
        <linearGradient id="eng-heart" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3cc7b7" />
          <stop offset="100%" stopColor="#168e85" />
        </linearGradient>
      </defs>

      <circle cx="52" cy="58" r="44" fill="#e5f7f3" />
      <circle cx="318" cy="246" r="56" fill="#d8f1ec" opacity="0.85" />
      <Dots x={20} y={228} rows={3} cols={4} />

      {/* Chat bubbles */}
      <g>
        <rect
          x="48"
          y="58"
          width="132"
          height="52"
          rx="16"
          fill="#ffffff"
          stroke="#d7ebe7"
          strokeWidth="2"
        />
        <path d="M78 108l-8 14 22-14Z" fill="#ffffff" stroke="#d7ebe7" strokeWidth="2" />
        <rect x="66" y="74" width="86" height="8" rx="4" fill="#dff2ee" />
        <rect x="66" y="90" width="56" height="8" rx="4" fill="#ebf6f4" />
      </g>
      <g>
        <rect x="180" y="110" width="132" height="48" rx="16" fill="#2fb8aa" />
        <path d="M276 156l10 12-24-12Z" fill="#2fb8aa" />
        <rect x="196" y="124" width="72" height="7" rx="3.5" fill="#ffffff" opacity="0.75" />
        <rect x="196" y="138" width="46" height="7" rx="3.5" fill="#ffffff" opacity="0.45" />
      </g>

      {/* Heart */}
      <g>
        <path
          d="M180 246c-44-28-68-52-68-82 0-23 17-40 39-40 14 0 24 6 29 17 5-11 15-17 29-17 22 0 39 17 39 40 0 30-24 54-68 82Z"
          fill="url(#eng-heart)"
        />
        <path
          d="M128 174h22l8-14 10 30 9-20 7 4h25"
          fill="none"
          stroke="#ffffff"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      <g>
        <circle cx="302" cy="112" r="18" fill="#ffffff" stroke="#bfe6df" strokeWidth="2" />
        <path d="M296 112h12M302 106v12" stroke="#2aa99c" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export const STEP_ILLUSTRATIONS = [
  AccountIllustration,
  CertificateIllustration,
  LocationIllustration,
  ScheduleIllustration,
  EngagementIllustration,
  PaymentIllustration,
  ChannelsVerificationIllustration,
];

export const STEP_ILLUSTRATION_COPY = [
  {
    title: 'A trusted clinician profile',
    description:
      'Your name, contact details and credentials help patients recognise you and keep your account secure.',
  },
  {
    title: 'Why we verify credentials?',
    description:
      'Verification helps us ensure quality care and build trust with your patients before your profile goes live.',
  },
  {
    title: 'Be found where it matters',
    description:
      'Your facility and practice location power specialist discovery, appointment routing and home visit planning.',
  },
  {
    title: 'Care that fits your day',
    description:
      'Patients can only book slots inside your working hours. You can change these at any time from your profile.',
  },
  {
    title: 'Meet patients where they are',
    description:
      'Turn on the channels you are comfortable with. Patients can reach you through chat, calls or the assistant.',
  },
  {
    title: 'Transparent, reliable payouts',
    description:
      'Consultation earnings are settled on your chosen schedule directly to your bank account.',
  },
  {
    title: 'Verify only what you use',
    description:
      'Confirm your email, SMS, WhatsApp or Telegram channels now, or submit and verify them later from your profile.',
  },
];
