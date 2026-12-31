import React from 'react';

interface SchoolBusIllustrationProps {
  variant?: 'front' | 'side';
  className?: string;
}

/**
 * Clean flat-vector school bus illustration inspired by a classic yellow school bus
 * on deep navy (#001B4E) or inside a soft peach blob (#FAD0C4).
 */
export function SchoolBusIllustration({
  variant = 'front',
  className = '',
}: SchoolBusIllustrationProps) {
  if (variant === 'side') {
    return (
      <svg
        viewBox="0 0 280 175"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label="NEPS yellow school bus illustration"
      >
        {/* Soft peach organic backdrop blob */}
        <path
          d="M36 96C26 60 66 24 128 20C190 16 248 34 252 84C256 130 202 158 140 156C78 154 44 128 36 96Z"
          fill="#FAD0C4"
        />
        <ellipse cx="222" cy="30" rx="10" ry="4" fill="#E56B45" opacity="0.85" transform="rotate(-12 222 30)" />
        <circle cx="54" cy="48" r="4" fill="#F59E0B" opacity="0.8" />
        <circle cx="240" cy="118" r="3.5" fill="#E56B45" opacity="0.7" />
        <circle cx="72" cy="138" r="3" fill="#E56B45" opacity="0.6" />

        {/* Ground shadow */}
        <ellipse cx="142" cy="136" rx="88" ry="6" fill="#001B4E" opacity="0.14" />

        {/* Bus body */}
        <g>
          {/* Rear & main chassis */}
          <rect x="64" y="54" width="136" height="68" rx="10" fill="#FDB927" stroke="#001B4E" strokeWidth="2.5" />
          {/* Front hood */}
          <path
            d="M192 80H214C219.5 80 224 84.5 224 90V116C224 119.3 221.3 122 218 122H192V80Z"
            fill="#FDB927"
            stroke="#001B4E"
            strokeWidth="2.5"
          />
          {/* Roof dome */}
          <path
            d="M74 54C74 47 80 43 88 43H172C181 43 188 47 190 54H74Z"
            fill="#FDEE00"
            stroke="#001B4E"
            strokeWidth="2.2"
          />
          {/* Side accent stripe */}
          <rect x="65" y="96" width="128" height="10" fill="#001B4E" opacity="0.12" />
          <rect x="65" y="108" width="158" height="5" fill="#E56B45" opacity="0.9" />

          {/* Side windows */}
          <rect x="74" y="62" width="22" height="24" rx="4" fill="#93C5FD" stroke="#001B4E" strokeWidth="2" />
          <rect x="102" y="62" width="22" height="24" rx="4" fill="#93C5FD" stroke="#001B4E" strokeWidth="2" />
          <rect x="130" y="62" width="22" height="24" rx="4" fill="#93C5FD" stroke="#001B4E" strokeWidth="2" />
          <rect x="158" y="62" width="28" height="24" rx="4" fill="#BFDBFE" stroke="#001B4E" strokeWidth="2" />
          {/* Window glare */}
          <path d="M79 81L90 66" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <path d="M107 81L118 66" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <path d="M135 81L146 66" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.7" />

          {/* Smiling driver silhouette inside front window */}
          <circle cx="172" cy="75" r="6" fill="#FED7AA" />
          <path d="M166 72C166 68 178 68 178 72Z" fill="#001B4E" />
          <circle cx="170" cy="75" r="0.9" fill="#001B4E" />
          <circle cx="174" cy="75" r="0.9" fill="#001B4E" />
          <path d="M170 78C171.2 79.3 172.8 79.3 174 78" stroke="#001B4E" strokeWidth="1.2" strokeLinecap="round" />

          {/* School Bus text */}
          <text
            x="128"
            y="102"
            textAnchor="middle"
            fill="#001B4E"
            fontSize="10.5"
            fontWeight="800"
            fontFamily="Inter, system-ui, sans-serif"
            letterSpacing="0.8"
          >
            NEPS BUS
          </text>

          {/* Headlight & bumper */}
          <circle cx="220" cy="96" r="4" fill="#FDEE00" stroke="#001B4E" strokeWidth="1.8" />
          <rect x="218" y="114" width="12" height="6" rx="2" fill="#E5E7EB" stroke="#001B4E" strokeWidth="1.8" />
          <rect x="59" y="114" width="10" height="6" rx="2" fill="#E5E7EB" stroke="#001B4E" strokeWidth="1.8" />

          {/* Stop sign arm */}
          <rect x="64" y="88" width="5" height="9" rx="1" fill="#DC2626" />

          {/* Wheels */}
          <circle cx="98" cy="124" r="14" fill="#18181B" stroke="#001B4E" strokeWidth="2" />
          <circle cx="98" cy="124" r="6" fill="#E5E7EB" />
          <circle cx="98" cy="124" r="2.2" fill="#18181B" />

          <circle cx="192" cy="124" r="14" fill="#18181B" stroke="#001B4E" strokeWidth="2" />
          <circle cx="192" cy="124" r="6" fill="#E5E7EB" />
          <circle cx="192" cy="124" r="2.2" fill="#18181B" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 360 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="NEPS yellow school bus with driver and students"
    >
      {/* Decorative dots around the bus like the reference */}
      <circle cx="62" cy="96" r="6" fill="#FFFFFF" opacity="0.9" />
      <circle cx="290" cy="70" r="10" fill="#DBEAFE" opacity="0.88" />
      <circle cx="312" cy="128" r="4" fill="#FDEE00" opacity="0.8" />
      <circle cx="52" cy="196" r="3.5" fill="#FDEE00" opacity="0.65" />

      {/* Subtle motion lines */}
      <path d="M58 148C54 156 54 166 58 174" stroke="#FDB927" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      <path d="M302 148C306 156 306 166 302 174" stroke="#FDB927" strokeWidth="3" strokeLinecap="round" opacity="0.6" />

      {/* Ground shadow */}
      <ellipse cx="180" cy="264" rx="112" ry="11" fill="#000D26" opacity="0.55" />

      {/* Side mirrors */}
      <path d="M90 120H72C68 120 66 123 66 127V154C66 157 68 159 71 159H88" stroke="#52525B" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="61" y="128" width="14" height="32" rx="4" fill="#3F3F46" stroke="#18181B" strokeWidth="2" />
      <path d="M270 120H288C292 120 294 123 294 127V154C294 157 292 159 289 159H272" stroke="#52525B" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="285" y="128" width="14" height="32" rx="4" fill="#3F3F46" stroke="#18181B" strokeWidth="2" />

      {/* Wheels */}
      <rect x="102" y="228" width="32" height="36" rx="8" fill="#18181B" />
      <rect x="108" y="232" width="20" height="28" rx="4" fill="#27272A" />
      <rect x="226" y="228" width="32" height="36" rx="8" fill="#18181B" />
      <rect x="232" y="232" width="20" height="28" rx="4" fill="#27272A" />

      {/* Top amber warning lights */}
      <circle cx="110" cy="64" r="9" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
      <circle cx="250" cy="64" r="9" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
      <circle cx="128" cy="58" r="5" fill="#DC2626" />
      <circle cx="232" cy="58" r="5" fill="#DC2626" />

      {/* Roof arch */}
      <path
        d="M98 78C98 54 128 40 180 40C232 40 262 54 262 78V98H98V78Z"
        fill="#F59E0B"
        stroke="#001B4E"
        strokeWidth="3"
      />
      {/* Roof highlight */}
      <path
        d="M114 70C118 54 142 46 180 46C218 46 242 54 246 70"
        stroke="#FDE047"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* SCHOOL BUS header board */}
      <rect x="122" y="64" width="116" height="24" rx="6" fill="#27272A" stroke="#FDEE00" strokeWidth="1.8" />
      <text
        x="180"
        y="81"
        textAnchor="middle"
        fill="#FDEE00"
        fontSize="14"
        fontWeight="800"
        fontFamily="Outfit, Inter, system-ui, sans-serif"
        letterSpacing="1.2"
      >
        SCHOOL BUS
      </text>

      {/* Main cabin body */}
      <rect x="90" y="92" width="180" height="106" rx="18" fill="#FDB927" stroke="#001B4E" strokeWidth="3" />

      {/* Windshield */}
      <rect x="104" y="102" width="152" height="72" rx="10" fill="#E0F2FE" stroke="#18181B" strokeWidth="4" />
      {/* Center divider bar */}
      <rect x="178" y="102" width="4" height="72" fill="#18181B" />

      {/* Happy passengers — left side */}
      {/* Kid 1 */}
      <g>
        <circle cx="132" cy="144" r="14" fill="#FDBA74" />
        <path d="M118 140C118 128 146 128 146 140C142 135 122 135 118 140Z" fill="#7C2D12" />
        <circle cx="127" cy="143" r="1.8" fill="#18181B" />
        <circle cx="137" cy="143" r="1.8" fill="#18181B" />
        <path d="M126 149C129 154 135 154 138 149" fill="#FFFFFF" stroke="#18181B" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M117 174C117 162 147 162 147 174Z" fill="#EF4444" />
      </g>
      {/* Kid 2 */}
      <g>
        <circle cx="158" cy="149" r="12" fill="#FED7AA" />
        <circle cx="147" cy="141" r="4.5" fill="#18181B" />
        <circle cx="169" cy="141" r="4.5" fill="#18181B" />
        <path d="M146 146C146 135 170 135 170 146C166 141 150 141 146 146Z" fill="#18181B" />
        <circle cx="154" cy="148" r="1.6" fill="#18181B" />
        <circle cx="162" cy="148" r="1.6" fill="#18181B" />
        <path d="M153 153C156 157 160 157 163 153" stroke="#18181B" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M144 174C144 164 172 164 172 174Z" fill="#2563EB" />
      </g>

      {/* Happy driver — right side */}
      <g>
        <circle cx="222" cy="138" r="15" fill="#FDBA74" />
        {/* Cap */}
        <path d="M206 132C206 122 238 122 238 132Z" fill="#1D4ED8" />
        <rect x="204" y="130" width="36" height="5" rx="2.5" fill="#1E3A8A" />
        <circle cx="222" cy="126" r="2.2" fill="#FDEE00" />
        <circle cx="216" cy="139" r="1.8" fill="#18181B" />
        <circle cx="228" cy="139" r="1.8" fill="#18181B" />
        <path d="M215 146C219 151 225 151 229 146" fill="#FFFFFF" stroke="#18181B" strokeWidth="1.5" strokeLinecap="round" />
        {/* Shirt */}
        <path d="M202 174C202 158 242 158 242 174Z" fill="#2563EB" />
        <path d="M217 159L222 169L227 159Z" fill="#FFFFFF" />
        {/* Steering wheel */}
        <path d="M208 172C208 164 236 164 236 172" stroke="#18181B" strokeWidth="4" strokeLinecap="round" fill="none" />
      </g>

      {/* Window glare stripes */}
      <path d="M114 166L134 110" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" opacity="0.28" />
      <path d="M192 166L208 112" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.22" />

      {/* Windshield wipers */}
      <path d="M126 173L164 159" stroke="#18181B" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M234 173L196 159" stroke="#18181B" strokeWidth="3.5" strokeLinecap="round" />

      {/* Lower front hood */}
      <rect x="82" y="176" width="196" height="58" rx="18" fill="#F59E0B" stroke="#001B4E" strokeWidth="3" />
      <rect x="92" y="180" width="176" height="12" rx="6" fill="#FDB927" opacity="0.85" />

      {/* Front radiator grille */}
      <rect x="138" y="188" width="84" height="36" rx="6" fill="#3F3F46" stroke="#18181B" strokeWidth="2.5" />
      <line x1="145" y1="196" x2="215" y2="196" stroke="#18181B" strokeWidth="3" />
      <line x1="145" y1="204" x2="215" y2="204" stroke="#18181B" strokeWidth="3" />
      <line x1="145" y1="212" x2="215" y2="212" stroke="#18181B" strokeWidth="3" />

      {/* Headlights */}
      <circle cx="110" cy="202" r="14" fill="#FDE047" stroke="#001B4E" strokeWidth="3" />
      <circle cx="110" cy="202" r="8" fill="#FEF9C3" />
      <circle cx="250" cy="202" r="14" fill="#FDE047" stroke="#001B4E" strokeWidth="3" />
      <circle cx="250" cy="202" r="8" fill="#FEF9C3" />

      {/* Turn signals */}
      <circle cx="102" cy="184" r="4.5" fill="#EA580C" />
      <circle cx="258" cy="184" r="4.5" fill="#EA580C" />

      {/* Chrome bumper + NEPS plate */}
      <rect x="76" y="226" width="208" height="16" rx="8" fill="#E5E7EB" stroke="#18181B" strokeWidth="2.5" />
      <rect x="150" y="227" width="60" height="14" rx="3" fill="#FDEE00" stroke="#18181B" strokeWidth="1.8" />
      <text
        x="180"
        y="237.5"
        textAnchor="middle"
        fill="#18181B"
        fontSize="9.5"
        fontWeight="800"
        fontFamily="JetBrains Mono, monospace"
        letterSpacing="1"
      >
        NEPS
      </text>
    </svg>
  );
}
