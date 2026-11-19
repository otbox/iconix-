import { useId } from 'react';

type GoogleMapsIconProps = {
  size?: number;
};

// Pin do Google Maps nas quatro cores da marca. O lucide-react não tem ícones
// de marca, então o desenho fica aqui. É decorativo: o texto do link já diz
// para onde ele leva.
export function GoogleMapsIcon({ size = 16 }: GoogleMapsIconProps) {
  const clipId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M12 1a7.5 7.5 0 0 0-7.5 7.5c0 5.25 6.2 11.9 6.97 12.7.3.3.76.3 1.06 0C13.3 20.4 19.5 13.75 19.5 8.5A7.5 7.5 0 0 0 12 1z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="24" height="6" fill="#EA4335" />
        <rect x="0" y="6" width="12" height="8" fill="#4285F4" />
        <rect x="12" y="6" width="12" height="8" fill="#FBBC04" />
        <rect x="0" y="14" width="24" height="10" fill="#34A853" />
      </g>
      <circle cx="12" cy="8.5" r="2.8" fill="#fff" />
    </svg>
  );
}
