import { Fragment, type CSSProperties, type ReactNode } from "react";

import { tokenMarks, type BandMark, type MarginToken } from "./header-footer";

/** Draws a header's or footer's text with its formatting, as its editor does. */
export function MarginTokens({
  tokens,
  show,
}: {
  tokens: MarginToken[];
  /** The text of tokens on the page they are drawn on. */
  show: (tokens: MarginToken[]) => string;
}) {
  return tokens.map((token, index) => (
    // Tokens have no identity of their own and are drawn without state.
    // oxlint-disable-next-line react/no-array-index-key
    <Fragment key={index}>
      {tokenMarks(token).reduceRight<ReactNode>(
        (children, mark) => markElement(mark, children),
        show([token]),
      )}
    </Fragment>
  ));
}

/** The element the editor writes for a mark (extensions.ts), so editor.css styles both alike. */
function markElement({ type, attrs = {} }: BandMark, children: ReactNode) {
  switch (type) {
    case "bold":
      return <strong>{children}</strong>;
    case "italic":
      return <em>{children}</em>;
    case "underline":
      return <u>{children}</u>;
    case "strike":
      return <s>{children}</s>;
    case "subscript":
      return <sub>{children}</sub>;
    case "superscript":
      return <sup>{children}</sup>;
    case "code":
      return <code>{children}</code>;
    case "highlight":
      return <mark style={{ backgroundColor: attrs.color as string | undefined }}>{children}</mark>;
    case "textStyle": {
      const color = attrs.color as string | null | undefined;
      const weight = attrs.fontWeight as number | null | undefined;
      const style = {
        fontFamily: attrs.fontFamily as string | undefined,
        fontSize: attrs.fontSize as string | undefined,
        ...(color && { color, "--text-color": color }),
        ...(weight && { "--font-weight": weight }),
      } as CSSProperties;
      return (
        <span data-font-weight={weight ?? undefined} style={style}>
          {children}
        </span>
      );
    }
    default:
      return children;
  }
}
