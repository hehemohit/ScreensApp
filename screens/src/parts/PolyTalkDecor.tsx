// Low-poly chair-seated viewer, hills, trees, clouds, and floating geometric items for the Talk screen.
import type { Geometry } from '../Wall.tsx';

/** Low-poly hills/trees, floating poly items, and a person sitting on a chair watching the center screen. */
export function PolyTalkDecor({ g, rightX, rightW, calm }: { g: Geometry; rightX: number; rightW: number; calm: boolean }) {
  const footY = g.S.y + g.S.h;
  const crowdW = Math.min(rightW, Math.round(g.W * 0.24));
  const crowdH = Math.round(crowdW * 0.56);

  return (
    <div className="abs" style={{ inset: 0, pointerEvents: 'none', zIndex: 2, overflow: 'hidden' }}>
      {/* Floating low-poly clouds & faceted poly crystals in the upper margins */}
      <svg
        viewBox="0 0 1200 320"
        width={g.W}
        height={Math.round(g.H * 0.27)}
        className="abs"
        style={{ left: 0, top: 0, opacity: 0.72 }}
        aria-hidden="true"
      >
        {/* Left poly cloud */}
        <g style={!calm ? { animation: 'poly-bird-flap 4.8s ease-in-out infinite alternate', transformOrigin: '140px 70px' } : undefined}>
          <polygon points="60,82 95,48 150,42 185,68 175,92 74,94" fill="#2c3e50" stroke="#4285f4" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="95,48 150,42 128,74" fill="#3b546e" stroke="#4285f4" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="150,42 185,68 128,74" fill="#233242" stroke="#4285f4" strokeWidth="1.5" strokeLinejoin="round" />
        </g>

        {/* Floating faceted poly diamond (top-left) */}
        <g style={!calm ? { animation: 'poly-bird-flap 3.6s ease-in-out 0.6s infinite alternate', transformOrigin: '240px 44px' } : undefined}>
          <polygon points="240,18 258,44 240,70 222,44" fill="#f9ab00" stroke="#1e1e1e" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="240,18 258,44 240,46" fill="#ffd257" />
          <polygon points="240,46 258,44 240,70" fill="#c48300" />
        </g>

        {/* Right poly cloud */}
        <g style={!calm ? { animation: 'poly-bird-flap 5.2s ease-in-out 1.1s infinite alternate', transformOrigin: '1040px 64px' } : undefined}>
          <polygon points="975,78 1012,42 1068,38 1112,66 1098,88 986,88" fill="#263b2d" stroke="#34a853" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="1012,42 1068,38 1044,70" fill="#32523c" stroke="#34a853" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="1068,38 1112,66 1044,70" fill="#1e3024" stroke="#34a853" strokeWidth="1.5" strokeLinejoin="round" />
        </g>

        {/* Low-poly paper plane (top-right) */}
        <g style={!calm ? { animation: 'poly-bird-flap 3.2s ease-in-out 0.3s infinite alternate', transformOrigin: '925px 46px' } : undefined}>
          <polygon points="895,48 955,28 925,62" fill="#f0f0f0" stroke="#1e1e1e" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="925,62 955,28 934,68" fill="#b8b8b8" stroke="#1e1e1e" strokeWidth="2" strokeLinejoin="round" />
        </g>
      </svg>

      {/* Bottom-right: low-poly hills, tree, perched bird, and a person sitting on a chair looking at the output screen */}
      <svg
        viewBox="0 0 520 290"
        width={crowdW}
        height={crowdH}
        className="abs"
        style={{ left: rightX + Math.round((rightW - crowdW) / 2), top: footY - crowdH }}
        aria-hidden="true"
      >
        {/* Distant low-poly hills */}
        <polygon points="10,290 110,195 230,225 340,175 510,290" fill="#1e2f24" stroke="#34a853" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="340,175 510,290 290,290" fill="#263d2d" stroke="#34a853" strokeWidth="1.5" strokeLinejoin="round" />

        {/* Low-poly tree (right) */}
        <polygon points="452,248 462,248 462,290 452,290" fill="#7a5230" />
        <polygon points="457,132 496,204 418,204" fill="#34a853" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
        <polygon points="457,132 496,204 457,204" fill="#24783a" />
        <polygon points="457,172 504,250 410,250" fill="#34a853" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
        <polygon points="457,172 504,250 457,250" fill="#24783a" />

        {/* Perched little low-poly bird on the tree */}
        <g style={!calm ? { animation: 'poly-bird-flap 1.4s ease-in-out infinite alternate', transformOrigin: '434px 168px' } : undefined}>
          <polygon points="424,166 440,158 448,166 438,174" fill="#f9ab00" stroke="#1e1e1e" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="448,163 456,166 448,169" fill="#ea4335" />
        </g>

        {/* Low-poly person sitting on a chair (bottom-left of this area, facing LEFT toward the center output screen) */}
        <g>
          {/* Chair back legs & front legs */}
          <polygon points="154,238 164,238 168,290 158,290" fill="#8a8a8a" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="84,238 94,238 90,290 80,290" fill="#b8b8b8" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Chair backrest (on the right side, behind seated person) */}
          <polygon points="148,162 166,160 162,238 144,238" fill="#5e5e5e" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Chair seat */}
          <polygon points="78,228 164,228 164,242 78,242" fill="#707070" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />

          {/* Seated person's legs & shoes (facing left) */}
          <polygon points="72,216 132,212 128,232 66,232" fill="#263238" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="66,226 88,226 82,282 60,282" fill="#1c262b" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="44,280 82,276 84,290 42,290" fill="#f0f0f0" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />

          {/* Seated person's torso (Blue hoodie, slight lean forward looking at screen) */}
          <g style={!calm ? { animation: 'poly-bird-flap 3.4s ease-in-out infinite alternate', transformOrigin: '124px 226px' } : undefined}>
            <polygon points="104,160 144,164 140,228 96,228" fill="#4285f4" stroke="#1e1e1e" strokeWidth="3" strokeLinejoin="round" />
            <polygon points="124,162 144,164 140,228 122,228" fill="#2a62bd" />
            {/* Arm resting forward with notebook/tablet */}
            <polygon points="104,174 74,204 86,214 116,188" fill="#4285f4" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="62,202 88,198 92,212 64,216" fill="#f9ab00" stroke="#1e1e1e" strokeWidth="2" strokeLinejoin="round" />
            {/* Head (3/4 profile facing LEFT & slightly tilted up toward the output screen) */}
            <polygon points="94,126 126,124 134,148 114,162 92,150" fill="#ffd2a6" stroke="#1e1e1e" strokeWidth="3" strokeLinejoin="round" />
            {/* Hair */}
            <polygon points="94,126 128,120 138,142 124,146 116,134 94,134" fill="#1e1e1e" stroke="#1e1e1e" strokeWidth="2" strokeLinejoin="round" />
            {/* Eye looking left toward the screen */}
            <circle cx="101" cy="140" r="2.3" fill="#1e1e1e" />
          </g>
        </g>
      </svg>
    </div>
  );
}
