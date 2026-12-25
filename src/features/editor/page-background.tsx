import {
  borderLines,
  WATERMARK_FONT,
  WATERMARK_OPACITY,
  watermarkSize,
  type PageBackgroundOptions,
} from "./page-background-shapes";

/** The watermark and border of one sheet, behind its text. Print draws the same shapes. */
export function PageBackground(options: PageBackgroundOptions) {
  const { width, height, watermark } = options;
  const lines = borderLines(options);
  if (!watermark && lines.length === 0) return null;

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      className="pointer-events-none absolute inset-0 size-full select-none"
    >
      {watermark && (
        <text
          x={width / 2}
          y={height / 2}
          transform={`rotate(-45 ${width / 2} ${height / 2})`}
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily={WATERMARK_FONT}
          fontWeight={700}
          fontSize={watermarkSize(watermark, width, height).fontSize}
          fillOpacity={WATERMARK_OPACITY}
          className="fill-muted-foreground"
        >
          {watermark}
        </text>
      )}
      {lines.map(({ dash, ...line }) => (
        <rect
          key={line.x}
          {...line}
          fill="none"
          strokeDasharray={dash}
          className="stroke-card-foreground"
        />
      ))}
    </svg>
  );
}
