'use client';

import ContainerSnowCap from './ContainerSnowCap';

/**
 * Rich winter snowbank & frost atmosphere around the DeparturesBoard:
 * thick sculpted snow along the upper border, corner icicles, and subtle frosted glow.
 * Zero interference with countdowns, split-flap transitions, or table links.
 */
export default function DeparturesSnowOverlay() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible rounded-[16px]">
      {/* Subtle frost aura around the container */}
      <div
        className="absolute inset-0 rounded-[16px]"
        style={{
          boxShadow:
            'inset 0 1px 0 rgba(226, 241, 255, 0.34), inset 0 0 24px rgba(175, 214, 255, 0.06), 0 0 30px -12px rgba(185, 220, 255, 0.24)',
        }}
      />

      {/* Larger sculpted snowbank along the upper border with corner icicles */}
      <ContainerSnowCap id="departures" thickness="lg" icicles />
    </div>
  );
}
