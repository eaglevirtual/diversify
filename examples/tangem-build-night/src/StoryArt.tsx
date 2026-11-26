import React from 'react';
import { motion } from 'framer-motion';
import { drawIn, duration, easing, springSoft } from '@/lib/motion-tokens';
import { GUARDIAN_PALETTE, SHIELD_D, VISOR_D } from '@/components/shared/guardian-mark';

/*
 * StoryArt — one editorial SVG per beat. Navy-ink stage, warm gold + ice blue
 * from the foundry palette. Each motion element takes `reduced` so callers can
 * pass useReducedMotion(): when set, initial={false} renders the final frame
 * with no entrance at all — readable SSR and a static reduced-motion page.
 */

const NAVY = '#0d2140';
const NAVY_DEEP = '#081225';
const FACADE = '#17355f';
const WINDOW = '#255091';
const GOLD = '#f59e0b';
const GOLD_DARK = '#b45309';
const PAPER = '#faf7ef';
const BLUE = '#3b82f6';
const INK_LIGHT = '#c9d6ea';
const CARD = '#0a0f1c';
const FONT = 'Inter, sans-serif';

const once = { ...drawIn };

type ArtProps = { reduced?: boolean };

export function ShopScene({ reduced = false }: ArtProps) {
  return (
    <svg viewBox="0 0 600 320" role="img" aria-label="A London coffee shop front; a $1,000 supplier invoice and a Tangem card in the foreground" className="block h-auto w-full">
      <rect width="600" height="320" fill={NAVY} />
      {/* pavement */}
      <rect y="272" width="600" height="48" fill={NAVY_DEEP} />

      {/* facade */}
      <rect x="48" y="52" width="330" height="220" rx="4" fill={FACADE} />
      {/* shop sign */}
      <rect x="64" y="66" width="298" height="36" rx="3" fill={NAVY_DEEP} />
      <text x="213" y="91" textAnchor="middle" fill={GOLD} fontSize="19" fontWeight="700" fontFamily={FONT} letterSpacing="3">
        KILN LANE COFFEE
      </text>

      {/* awning — one-shot draw-in */}
      <motion.g
        initial={reduced ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...once, delay: 0.15 }}
      >
        {Array.from({ length: 7 }, (_, i) => (
          <path
            key={i}
            d={`M${64 + i * 42.5} 102 l0 26 a21 12 0 0 0 42.5 0 l0 -26 z`}
            fill={i % 2 === 0 ? GOLD : NAVY_DEEP}
          />
        ))}
        <rect x="64" y="102" width="298" height="6" fill={NAVY_DEEP} />
      </motion.g>

      {/* window with takeaway cups */}
      <rect x="72" y="148" width="132" height="98" rx="3" fill={WINDOW} />
      <rect x="72" y="148" width="132" height="10" fill={NAVY_DEEP} opacity="0.5" />
      <g fill={PAPER}>
        <path d="M96 198 l5 34 a4 4 0 0 0 4 4 l14 0 a4 4 0 0 0 4 -4 l5 -34 z" />
        <rect x="92" y="192" width="40" height="8" rx="3" />
        <path d="M152 202 l4 30 a4 4 0 0 0 4 4 l12 0 a4 4 0 0 0 4 -4 l4 -30 z" />
        <rect x="148" y="196" width="34" height="7" rx="3" />
      </g>
      <text x="138" y="178" textAnchor="middle" fill={INK_LIGHT} fontSize="13" fontFamily={FONT}>flat white · batch brew</text>

      {/* door */}
      <rect x="220" y="148" width="84" height="124" rx="3" fill={NAVY_DEEP} />
      <rect x="230" y="158" width="64" height="66" rx="2" fill={WINDOW} opacity="0.55" />
      <circle cx="294" cy="244" r="4" fill={GOLD} />

      {/* £ price board leaning on the front */}
      <g transform="rotate(-4 336 202)">
        <rect x="312" y="160" width="62" height="84" rx="4" fill={PAPER} />
        <text x="343" y="196" textAnchor="middle" fill={NAVY} fontSize="26" fontWeight="800" fontFamily={FONT}>£</text>
        <text x="343" y="222" textAnchor="middle" fill={NAVY} fontSize="12" fontFamily={FONT}>prices in</text>
        <text x="343" y="238" textAnchor="middle" fill={NAVY} fontSize="12" fontFamily={FONT}>pounds</text>
      </g>

      {/* invoice sliding out — the one motion that matters */}
      <motion.g
        initial={reduced ? false : { opacity: 0, y: -46 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springSoft, delay: 0.35 }}
        style={{ transformOrigin: '480px 160px', rotate: '4deg' }}
      >
        <rect x="404" y="76" width="150" height="176" rx="4" fill={PAPER} />
        <text x="479" y="104" textAnchor="middle" fill={NAVY} fontSize="15" fontWeight="700" fontFamily={FONT} letterSpacing="2">INVOICE</text>
        <line x1="418" y1="118" x2="540" y2="118" stroke={NAVY} strokeOpacity="0.25" strokeWidth="2" />
        <line x1="418" y1="132" x2="526" y2="132" stroke={NAVY} strokeOpacity="0.25" strokeWidth="2" />
        <line x1="418" y1="146" x2="536" y2="146" stroke={NAVY} strokeOpacity="0.25" strokeWidth="2" />
        <text x="479" y="186" textAnchor="middle" fill={NAVY} fontSize="30" fontWeight="800" fontFamily={FONT}>$1,000</text>
        <g transform="rotate(-8 479 220)">
          <rect x="433" y="204" width="92" height="30" rx="3" fill="none" stroke="#b91c1c" strokeWidth="2.5" />
          <text x="479" y="225" textAnchor="middle" fill="#b91c1c" fontSize="15" fontWeight="800" fontFamily={FONT}>DUE FRI</text>
        </g>
      </motion.g>

      {/* bean sacks + crate at the kerb */}
      <g>
        <ellipse cx="404" cy="284" rx="26" ry="11" fill={GOLD_DARK} />
        <path d="M380 282 q6 -34 24 -34 q18 0 24 34 z" fill={GOLD_DARK} opacity="0.85" />
        <ellipse cx="404" cy="262" rx="10" ry="5" fill="#7c3a08" />
        <ellipse cx="400" cy="261" rx="2.4" ry="1.6" fill={GOLD} />
        <ellipse cx="409" cy="263" rx="2.4" ry="1.6" fill={GOLD} />
      </g>

      {/* Tangem hardware card — the shop's reserve, foreground hero */}
      <motion.g
        initial={reduced ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springSoft, delay: 0.55 }}
        transform="rotate(-5 500 270)"
      >
        <rect x="418" y="238" width="168" height="72" rx="11" fill={CARD} stroke={BLUE} strokeWidth="2" />
        <rect x="436" y="254" width="22" height="17" rx="3" fill={GOLD} />
        <path d="M464 262 q9 -9 18 0" stroke={GOLD} strokeWidth="2.5" fill="none" />
        <text x="502" y="276" textAnchor="middle" fill="#e8eef8" fontSize="24" fontWeight="800" fontFamily={FONT}>Tangem</text>
        <text x="502" y="298" textAnchor="middle" fill={GOLD} fontSize="13" fontFamily={FONT}>your wallet</text>
      </motion.g>
    </svg>
  );
}

export function SigningScene({ reduced = false }: ArtProps) {
  return (
    <svg viewBox="0 0 600 320" role="img" aria-label="Diagram: a Guardian shield's dashed request path reaching a phone, a large Tangem card held in front of it" className="block h-auto w-full">
      <rect width="600" height="320" fill={NAVY} />

      {/* Guardian mark (same geometry as the app mascot) */}
      <g transform="translate(56 34) scale(1.15)">
        <path d={SHIELD_D} fill={FACADE} stroke={GUARDIAN_PALETTE.edge} strokeWidth="2" strokeLinejoin="round" />
        <path d={VISOR_D} fill={GUARDIAN_PALETTE.visor} opacity="0.85" />
        <rect x="35" y="40" width="8" height="8" rx="1.5" fill={GUARDIAN_PALETTE.eye} />
        <rect x="57" y="40" width="8" height="8" rx="1.5" fill={GUARDIAN_PALETTE.eye} />
      </g>
      <text x="88" y="186" textAnchor="middle" fill={INK_LIGHT} fontSize="14" fontFamily={FONT}>the Guardian</text>
      <text x="88" y="204" textAnchor="middle" fill={INK_LIGHT} fontSize="12" opacity="0.75" fontFamily={FONT}>proposes, never signs</text>

      {/* dashed request path — arrives at the handset */}
      <motion.path
        d="M196 108 C 258 108, 300 106, 360 110"
        fill="none"
        stroke={BLUE}
        strokeWidth="2.5"
        strokeDasharray="8 7"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ ...once, delay: 0.4 }}
      />
      <motion.path
        d="M366 110 l-14 -6 l3 12 z"
        fill={BLUE}
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: duration.fast, delay: 0.95 }}
      />
      <text x="266" y="84" textAnchor="middle" fill={BLUE} fontSize="13" fontWeight="600" fontFamily={FONT}>Review on phone. Sign with card.</text>

      {/* phone — wireframe diagram, not an app screen */}
      <g>
        <rect x="368" y="48" width="160" height="230" rx="18" fill={NAVY_DEEP} stroke={INK_LIGHT} strokeOpacity="0.5" strokeWidth="2" />
        <rect x="380" y="72" width="136" height="178" rx="8" fill={FACADE} opacity="0.45" />
        <rect x="422" y="56" width="54" height="8" rx="4" fill={INK_LIGHT} opacity="0.4" />
        {/* abstract terms: lines, one figure, no UI chrome */}
        <rect x="404" y="92" width="90" height="9" rx="4.5" fill={INK_LIGHT} opacity="0.55" />
        <rect x="404" y="110" width="112" height="9" rx="4.5" fill={INK_LIGHT} opacity="0.35" />
        <rect x="404" y="128" width="74" height="9" rx="4.5" fill={INK_LIGHT} opacity="0.35" />
        <text x="448" y="186" textAnchor="middle" fill={GOLD} fontSize="30" fontWeight="800" fontFamily={FONT}>$</text>
        <rect x="404" y="204" width="112" height="9" rx="4.5" fill={INK_LIGHT} opacity="0.25" />
        <circle cx="448" cy="264" r="5" fill="none" stroke={INK_LIGHT} strokeOpacity="0.5" strokeWidth="2" />
        <text x="448" y="306" textAnchor="middle" fill={INK_LIGHT} fontSize="12" fontFamily={FONT}>your phone</text>
      </g>

      {/* Tangem card — big foreground hero, overlapping the phone's edge */}
      <motion.g
        initial={reduced ? false : { opacity: 0, y: -18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springSoft, delay: 0.7 }}
      >
        {/* NFC arcs between card and handset */}
        <motion.path d="M356 176 q20 -18 44 -8" stroke={GOLD} strokeWidth="2.5" fill="none"
          initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ ...once, delay: 1.05 }} />
        <motion.path d="M352 192 q14 -12 30 -5" stroke={GOLD} strokeWidth="2.5" fill="none" opacity="0.7"
          initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ ...once, delay: 1.2 }} />
        <rect x="155" y="159" width="235" height="115" rx="14" fill={CARD} stroke={BLUE} strokeWidth="2.5" />
        <rect x="176" y="182" width="28" height="21" rx="4" fill={GOLD} />
        <path d="M212 192 q10 -10 20 0" stroke={GOLD} strokeWidth="3" fill="none" />
        <text x="272" y="222" textAnchor="middle" fill="#e8eef8" fontSize="28" fontWeight="800" fontFamily={FONT}>Tangem</text>
        <text x="272" y="250" textAnchor="middle" fill={GOLD} fontSize="14" fontFamily={FONT}>your card — tap to sign</text>
      </motion.g>

      <text x="235" y="308" textAnchor="middle" fill={INK_LIGHT} fontSize="11" opacity="0.65" fontFamily={FONT}>
        illustration — no request was made drawing this
      </text>
    </svg>
  );
}

// Beat 02 — a Tangem card feeding a read-only slip. The slip text is owned by
// the app (slipMain/slipSub) so an attempted live read can honestly blank the
// focal value to "No verified spending amount".
export function WalletScene({ reduced = false, slipMain = '$200', slipSub = 'example reserve available to convert' }: ArtProps & { slipMain?: string; slipSub?: string }) {
  return (
    <svg viewBox="0 0 600 320" role="img" aria-label="A Tangem card feeding a read-only paper slip" className="block h-auto w-full">
      <rect width="600" height="320" fill={NAVY} />
      <rect y="286" width="600" height="34" fill={NAVY_DEEP} />

      {/* large Tangem card, tilted, feeding the slip */}
      <motion.g
        initial={reduced ? false : { opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ ...springSoft, delay: 0.15 }}
        transform="rotate(-6 190 210)"
      >
        <rect x="52" y="146" width="230" height="112" rx="14" fill={CARD} stroke={BLUE} strokeWidth="2.5" />
        <rect x="72" y="168" width="28" height="21" rx="4" fill={GOLD} />
        <path d="M108 178 q10 -10 20 0" stroke={GOLD} strokeWidth="3" fill="none" />
        <text x="168" y="208" textAnchor="middle" fill="#e8eef8" fontSize="28" fontWeight="800" fontFamily={FONT}>Tangem</text>
        <text x="168" y="236" textAnchor="middle" fill={GOLD} fontSize="14" fontFamily={FONT}>your wallet</text>
      </motion.g>
      <text x="165" y="296" textAnchor="middle" fill={INK_LIGHT} fontSize="12" opacity="0.75" fontFamily={FONT}>card stays in your hand</text>

      {/* dashed feed from card to slip */}
      <motion.path
        d="M286 202 C 322 198, 340 190, 362 182"
        fill="none"
        stroke={BLUE}
        strokeWidth="2.5"
        strokeDasharray="8 7"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ ...once, delay: 0.5 }}
      />
      <motion.path
        d="M368 180 l-14 -4 l4 12 z"
        fill={BLUE}
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: duration.fast, delay: 1.0 }}
      />
      <text x="330" y="160" textAnchor="middle" fill={BLUE} fontSize="12" fontWeight="600" fontFamily={FONT}>read only</text>

      {/* the read-only slip */}
      <motion.g
        initial={reduced ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springSoft, delay: 0.35 }}
      >
        <rect x="372" y="52" width="186" height="236" rx="6" fill={PAPER} />
        <g transform="rotate(-6 465 84)">
          <rect x="393" y="66" width="144" height="36" rx="4" fill="none" stroke={BLUE} strokeWidth="2.5" />
          <text x="465" y="91" textAnchor="middle" fill={BLUE} fontSize="18" fontWeight="800" fontFamily={FONT} letterSpacing="2">READ ONLY</text>
        </g>
        <line x1="390" y1="116" x2="540" y2="116" stroke={NAVY} strokeOpacity="0.2" strokeWidth="2" />
        {(() => {
          const words = slipMain.split(' ');
          const mid = Math.ceil(words.length / 2);
          const lines = words.length > 2 ? [words.slice(0, mid).join(' '), words.slice(mid).join(' ')] : [slipMain];
          return lines.map((line, i) => (
            <text
              key={i}
              x="465"
              y={lines.length === 1 ? 192 : 170 + i * 30}
              textAnchor="middle"
              fill={NAVY}
              fontSize={lines.length === 1 ? 40 : 21}
              fontWeight="800"
              fontFamily={FONT}
            >
              {line}
            </text>
          ));
        })()}
        <text x="465" y="216" textAnchor="middle" fill={NAVY} fontSize="12" fontFamily={FONT} opacity="0.75">{slipSub}</text>
        <line x1="390" y1="240" x2="540" y2="240" stroke={NAVY} strokeOpacity="0.2" strokeWidth="2" />
        <text x="465" y="266" textAnchor="middle" fill={GOLD_DARK} fontSize="13" fontWeight="700" fontFamily={FONT}>source: example scenario</text>
      </motion.g>
    </svg>
  );
}
