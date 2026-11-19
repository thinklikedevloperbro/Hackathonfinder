import { ImageResponse } from 'next/og';

// The home-screen icon iOS uses. Without it, "Add to Home Screen" falls back to a
// screenshot of the page, which looks broken next to every other app icon.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0e0d0b',
          color: '#ffc629',
          fontSize: 94,
          fontWeight: 800,
          letterSpacing: '-6px',
          paddingBottom: 8,
        }}
      >
        HF
      </div>
    ),
    { ...size }
  );
}
