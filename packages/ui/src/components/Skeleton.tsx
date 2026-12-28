import type { CSSProperties, HTMLAttributes } from 'react';

type SkeletonProps = HTMLAttributes<HTMLSpanElement> & {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
};

export function Skeleton({ className = '', width, height, radius, style, ...props }: SkeletonProps) {
  const inlineStyle: CSSProperties = { ...style };
  if (width !== undefined) inlineStyle.width = width;
  if (height !== undefined) inlineStyle.height = height;
  if (radius !== undefined) inlineStyle.borderRadius = radius;

  return (
    <span
      {...props}
      aria-hidden="true"
      className={`hc-skeleton ${className}`.trim()}
      style={inlineStyle}
    />
  );
}
