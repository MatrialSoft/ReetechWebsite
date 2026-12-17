/**
 * Camiseta vista de espalda, en estilo de ficha técnica.
 * Dorsal según el manual: apellido en mayúsculas y el número por debajo, en Saira Condensed Bold.
 */
export function IlustracionCamiseta({ className, apellido = "MEDINA", numero = "10" }: { className?: string; apellido?: string; numero?: string }) {
  return (
    <svg viewBox="0 0 420 460" className={className} aria-hidden fill="none">
      <defs>
        <linearGradient id="tela" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#232220" />
          <stop offset="1" stopColor="#121211" />
        </linearGradient>
        <pattern id="malla" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="0.6" fill="#ffffff" fillOpacity="0.05" />
        </pattern>
      </defs>
      {/* Prenda */}
      <path
        d="M132 46 Q210 70 288 46 L362 78 L410 178 L352 204 L332 162 L332 436 L88 436 L88 162 L68 204 L10 178 L58 78 Z"
        fill="url(#tela)"
        stroke="#ffffff"
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M132 46 Q210 70 288 46 L362 78 L410 178 L352 204 L332 162 L332 436 L88 436 L88 162 L68 204 L10 178 L58 78 Z" fill="url(#malla)" />
      {/* Cuello y costuras */}
      <path d="M132 46 Q210 82 288 46" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M88 162 L58 78 M332 162 L362 78" stroke="#ffffff" strokeOpacity="0.15" strokeDasharray="3 4" />
      {/* Dorsal */}
      <text x="210" y="150" textAnchor="middle" fill="#ffffff" style={{ fontFamily: "'Saira Condensed', sans-serif", fontWeight: 700, fontSize: 40, letterSpacing: "0.04em" }}>
        {apellido}
      </text>
      <text x="210" y="356" textAnchor="middle" fill="#DA291C" style={{ fontFamily: "'Saira Condensed', sans-serif", fontWeight: 700, fontSize: 200 }}>
        {numero}
      </text>
      {/* Cotas */}
      <g stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1">
        <path d="M108 116 H312" strokeDasharray="2 3" />
        <path d="M352 212 V356 M346 212 H358 M346 356 H358" />
      </g>
      <g fill="#ffffff" fillOpacity="0.6" style={{ fontFamily: "Saira, sans-serif", fontSize: 11, letterSpacing: "0.09em" }}>
        <text x="108" y="106">APELLIDO · MAYÚSCULAS</text>
        <text x="364" y="288" transform="rotate(90 364 288)" textAnchor="middle">
          NÚMERO · DEBAJO
        </text>
      </g>
    </svg>
  );
}
