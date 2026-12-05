// Low-poly chair-seated viewer, hills, trees, clouds, and floating geometric items for the Talk screen.
import type { Geometry } from '../Wall.tsx';

/** Low-poly hills/trees, floating poly items, and a person sitting on a chair watching the center screen. */
export function PolyTalkDecor({ g, calm }: { g: Geometry; calm: boolean }) {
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
    </div>
  );
}
