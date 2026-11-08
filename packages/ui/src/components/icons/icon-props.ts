export interface IconProps {
  className?: string;
  /** For the rare case that needs a size tokens/Tailwind classes can't express (e.g. a numeric
   *  prop computed at runtime, like `PbBrandMark`'s `size`). Most icons never need this. */
  style?: React.CSSProperties;
}
