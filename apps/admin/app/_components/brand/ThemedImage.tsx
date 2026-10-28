import Image from 'next/image';

export interface ThemedImageProps {
  /** Light-theme asset under `/brand`, e.g. `welcome`. Its dark variant is `${name}-dark`. */
  name: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  priority?: boolean;
}

/**
 * @description Renders a brand illustration with its dark variant swapped in under the Pebble dark
 * theme (Standards §2.5: every illustration ships a `-dark` file). Both are in the markup and CSS
 * picks one, so there's no flash when the theme changes.
 * @param props - Asset base name, alt text, intrinsic size, and classes for both images.
 */
export function ThemedImage({
  name,
  alt,
  width,
  height,
  className = '',
  priority = false,
}: ThemedImageProps): React.JSX.Element {
  return (
    <>
      <Image
        src={`/brand/${name}.svg`}
        alt={alt}
        width={width}
        height={height}
        unoptimized
        priority={priority}
        className={`${className} dark:hidden`}
      />
      <Image
        src={`/brand/${name}-dark.svg`}
        alt={alt}
        width={width}
        height={height}
        unoptimized
        priority={priority}
        className={`${className} hidden dark:block`}
      />
    </>
  );
}
