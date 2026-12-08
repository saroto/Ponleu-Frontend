import type { CSSProperties } from 'react'
import Image from 'next/image'
import mark from '@/assets/brand/ponleu-mark.png'
import { cn } from '@/lib/utils'

/**
 * The Ponleu emblem (sun over the temples, family under a roof, protecting hand).
 * Decorative: it always sits next to the written name, so it has no alt text.
 * Statically imported, so next/image serves a small resized copy instead of the 512px source.
 *
 * Source artwork: assets/brand/ponleu-logo-source.png. Its Khmer wordmark is misspelled, so the
 * app shows only the emblem and writes "Ponleu · ពន្លឺ" as text.
 */
export function BrandMark({ size = 36, className, priority }: { size?: number; className?: string; priority?: boolean }) {
  return (
    <Image
      src={mark}
      alt=""
      width={size}
      height={size}
      priority={priority}
      // The emblem's dark greens disappear on the dark theme: give it a light tile there, like an app icon.
      // Padding in px from the size (a % padding would be measured against the parent's width).
      style={{ '--tile-pad': `${Math.max(2, Math.round(size * 0.07))}px` } as CSSProperties}
      className={cn('shrink-0 dark:rounded-[22%] dark:bg-white dark:p-(--tile-pad)', className)}
    />
  )
}
