// A QR code on a white tile: dark on light, as every phone camera expects.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function Qr({ url, size, label, floor }: { url: string; size: number; label: string; floor: number }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then(setSvg).catch(() => setSvg(''));
  }, [url]);
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: Math.round(floor * 0.4) }}>
      <div className="card" style={{ width: size, height: size, borderRadius: Math.round(size * 0.06), padding: Math.round(size * 0.06) }}
        dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="eyebrow" style={{ fontSize: floor, color: 'var(--orange-text)' }}>{label}</div>
    </div>
  );
}
