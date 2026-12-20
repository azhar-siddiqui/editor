// Design-system rules for the Editor app, run by `vp lint` / `vp check`.
// The rules mirror "Design System" in AGENTS.md; keep the two in sync.
//
// Escape hatch: when a rule is wrong for one line, disable it on that line and say why:
//   // oxlint-disable-next-line design/no-raw-colors -- swatch previews the raw accent color
import { definePlugin, defineRule } from "vite-plus/lint/plugins";

// ---------------------------------------------------------------------------
// Finding class strings
// ---------------------------------------------------------------------------

const CLASS_FUNCTIONS = new Set(["cn", "cva", "clsx", "cx"]);
const CLASS_ATTRIBUTES = new Set(["className", "class"]);
// `const OPTION_CLASS = "..."`, `const buttonClassName = "..."`, `const itemClasses = "..."`
const CLASS_VARIABLE = /class(es|name)?$/i;

/**
 * Calls `onString(node, text)` for every string literal that is used as Tailwind classes:
 * `className` attributes, `cn()`/`cva()` arguments and `*_CLASS` constants.
 */
function visitClassStrings(onString) {
  const walk = (node) => {
    if (!node) return;
    switch (node.type) {
      case "Literal":
        if (typeof node.value === "string") onString(node, node.value);
        return;
      case "TemplateLiteral":
        for (const quasi of node.quasis) onString(quasi, quasi.value.cooked ?? quasi.value.raw);
        for (const expression of node.expressions) walk(expression);
        return;
      case "JSXExpressionContainer":
      case "TSAsExpression":
      case "TSSatisfiesExpression":
        return walk(node.expression);
      case "ConditionalExpression":
        walk(node.consequent);
        return walk(node.alternate);
      case "LogicalExpression":
        walk(node.left);
        return walk(node.right);
      case "ArrayExpression":
        return node.elements.forEach(walk);
      case "ObjectExpression":
        // clsx object syntax uses keys as classes; cva variants use values.
        for (const property of node.properties) {
          if (property.type !== "Property") continue;
          walk(property.key);
          walk(property.value);
        }
        return;
      // A nested cn()/cva() call is visited on its own; anything else isn't a class string.
      default:
        return;
    }
  };

  return {
    JSXAttribute(node) {
      if (node.name.type === "JSXIdentifier" && CLASS_ATTRIBUTES.has(node.name.name)) {
        walk(node.value);
      }
    },
    CallExpression(node) {
      if (node.callee.type === "Identifier" && CLASS_FUNCTIONS.has(node.callee.name)) {
        node.arguments.forEach(walk);
      }
    },
    VariableDeclarator(node) {
      if (node.id.type === "Identifier" && CLASS_VARIABLE.test(node.id.name)) walk(node.init);
    },
  };
}

/** Splits `hover:dark:bg-red-500/50` into `{ variants: ["hover", "dark"], utility: "bg-red-500/50" }`. */
function parseClass(token) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < token.length; i++) {
    const char = token[i];
    if (char === "[" || char === "(") depth++;
    else if (char === "]" || char === ")") depth--;
    else if (char === ":" && depth === 0) {
      parts.push(token.slice(start, i));
      start = i + 1;
    }
  }
  const utility = token
    .slice(start)
    .replace(/^!|!$/g, "")
    .replace(/^-(?=[a-z])/, "");
  return { variants: parts, utility };
}

/** A rule that checks every Tailwind class; `check` returns a message id or nothing. */
function classRule({ description, messages, check }) {
  return defineRule({
    meta: { type: "suggestion", docs: { description }, messages },
    create(context) {
      return visitClassStrings((node, text) => {
        for (const token of text.split(/\s+/)) {
          if (!token) continue;
          const found = check(parseClass(token), token);
          if (found) context.report({ node, messageId: found, data: { token } });
        }
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Class rules
// ---------------------------------------------------------------------------

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|mauve|olive|mist|taupe";
const COLOR_PREFIX =
  "bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|outline|fill|stroke|from|via|to|divide|placeholder|caret|accent|decoration|shadow|inset-shadow|drop-shadow";
const PALETTE_CLASS = new RegExp(
  `^(?:${COLOR_PREFIX})-(?:white|black|(?:${PALETTE})-\\d{2,3})(?:/\\S+)?$`,
);
const RAW_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color-mix)\(/i;
// `text-sm`, `text-left`, `text-ellipsis` are not colors.
const NON_COLOR_TEXT =
  /^text-(?:xs|sm|base|lg|[0-9]?xl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip)$/;
const COLOR_UTILITY = new RegExp(`^(?:${COLOR_PREFIX})-`);

const noRawColors = classRule({
  description: "Use semantic color tokens, not Tailwind palette colors or raw color values.",
  messages: {
    palette:
      "`{{token}}` is a raw palette color. Use a semantic token (bg-background, text-muted-foreground, bg-primary, text-success, ...).",
    raw: "`{{token}}` hard-codes a color. Use a semantic token; add a CSS variable in App.css if one is missing.",
  },
  check({ utility }) {
    if (PALETTE_CLASS.test(utility)) return "palette";
    if (utility.includes("[") && RAW_COLOR.test(utility)) return "raw";
  },
});

const noDarkVariant = classRule({
  description: "Dark mode comes from tokens; feature code doesn't add dark: color overrides.",
  messages: {
    dark: "`{{token}}`: dark mode comes from the tokens in App.css. Drop the dark: override, or fix the token.",
  },
  check({ variants, utility }) {
    if (!variants.includes("dark")) return;
    if (COLOR_UTILITY.test(utility) && !NON_COLOR_TEXT.test(utility)) return "dark";
  },
});

const LENGTH_VALUE = /^-?\d*\.?\d+(?:px|rem|em)$/;

const noArbitraryValues = classRule({
  description: "Use the Tailwind scale and theme tokens instead of arbitrary values.",
  messages: {
    length:
      "`{{token}}` uses an arbitrary length. Use the spacing scale (p-4, h-9, size-5, w-17). Arbitrary values are for layout math like w-[min(440px,38vw)].",
    radius: "`{{token}}`: use rounded-sm|md|lg|xl, which follow the user's corner-radius setting.",
    font: "`{{token}}`: fonts come from the Appearance settings. Don't hard-code a font family.",
  },
  check({ utility }) {
    const match = /^([a-z-]+)-\[(.+)\]$/.exec(utility);
    if (!match) return;
    const [, name, value] = match;
    if (name.startsWith("rounded")) return "radius";
    if (name === "font") return "font";
    if (LENGTH_VALUE.test(value)) return "length";
  },
});

const noCursorClasses = classRule({
  description: "Cursors come from global rules in App.css.",
  messages: {
    cursor:
      "`{{token}}`: clickable elements get a pointer from App.css. Remove it (cursor-default also breaks that rule). Give custom clickables a role instead.",
  },
  check({ utility }) {
    if (utility === "cursor-pointer" || utility === "cursor-default") return "cursor";
  },
});

const noNativeScroll = classRule({
  description: "Scroll regions use the shadcn ScrollArea.",
  messages: {
    scroll:
      "`{{token}}`: scroll pages and panels with <ScrollArea> from @/components/ui/scroll-area, not native overflow.",
  },
  check({ utility }) {
    if (/^overflow(?:-[xy])?-(?:auto|scroll)$/.test(utility)) return "scroll";
  },
});

const noHeavyElevation = classRule({
  description: "Elevation is borders first, then shadow-xs/sm. No heavy shadows or gradients.",
  messages: {
    shadow:
      "`{{token}}` is a heavy shadow. Use a border, then shadow-xs or shadow-sm (floating overlays use the ui/ components).",
    gradient: "`{{token}}`: gradients aren't part of the design system. Use a flat surface token.",
  },
  check({ utility }) {
    if (/^(?:drop-)?shadow-(?:lg|xl|2xl)$/.test(utility)) return "shadow";
    if (/^bg-(?:gradient|linear|radial|conic)-/.test(utility)) return "gradient";
  },
});

// ---------------------------------------------------------------------------
// JSX rules
// ---------------------------------------------------------------------------

const RAW_ELEMENTS = {
  button: "Button",
  input: "Input or InputGroup",
  select: "Select, NativeSelect or Combobox",
  textarea: "Textarea",
  dialog: "Dialog, Sheet or Drawer",
  table: "Table",
};

const noRawElements = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Feature code uses shadcn components, not raw form/table elements." },
    messages: {
      raw: "Use {{replacement}} from @/components/ui instead of a raw <{{element}}>.",
    },
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier") return;
        const replacement = RAW_ELEMENTS[node.name.name];
        if (replacement) {
          context.report({
            node,
            messageId: "raw",
            data: { element: node.name.name, replacement },
          });
        }
      },
    };
  },
});

/** Raw colors inside `style={{ ... }}`. Checked by the same rule as class names. */
const noRawStyleColors = (context) => ({
  JSXAttribute(node) {
    if (node.name.type !== "JSXIdentifier" || node.name.name !== "style") return;
    const object = node.value?.type === "JSXExpressionContainer" ? node.value.expression : null;
    if (object?.type !== "ObjectExpression") return;
    for (const property of object.properties) {
      if (property.type !== "Property") continue;
      const { value } = property;
      const text =
        value.type === "Literal" && typeof value.value === "string"
          ? value.value
          : value.type === "TemplateLiteral"
            ? value.quasis.map((q) => q.value.raw).join("")
            : null;
      if (text && RAW_COLOR.test(text)) {
        context.report({ node: value, messageId: "raw", data: { token: text } });
      }
    }
  },
});

const noRawColorsWithStyles = defineRule({
  meta: noRawColors.meta,
  create(context) {
    const classes = noRawColors.create(context);
    const styles = noRawStyleColors(context);
    return {
      ...classes,
      JSXAttribute(node) {
        classes.JSXAttribute(node);
        styles.JSXAttribute(node);
      },
    };
  },
});

const hasAttribute = (opening, names) =>
  opening.attributes.some(
    (a) =>
      a.type === "JSXSpreadAttribute" ||
      (a.type === "JSXAttribute" && a.name.type === "JSXIdentifier" && names.includes(a.name.name)),
  );

const LABEL_ATTRIBUTES = ["aria-label", "aria-labelledby"];

/** `<span className="sr-only">Close</span>` inside the button also labels it. */
const hasScreenReaderText = (element) =>
  element.children.some(
    (child) =>
      child.type === "JSXElement" &&
      child.openingElement.attributes.some(
        (a) =>
          a.type === "JSXAttribute" &&
          a.name.name === "className" &&
          a.value?.type === "Literal" &&
          /(?:^|\s)sr-only(?:\s|$)/.test(a.value.value),
      ),
  );

const iconButtonLabel = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Icon-only buttons need an accessible name." },
    messages: {
      label:
        'Icon-only <Button size="{{size}}"> needs an aria-label (and a Tooltip). With render={<Button />}, put aria-label on the outer component.',
    },
  },
  create(context) {
    return {
      JSXElement(node) {
        const opening = node.openingElement;
        if (opening.name.type !== "JSXIdentifier" || opening.name.name !== "Button") return;
        const size = opening.attributes.find(
          (a) => a.type === "JSXAttribute" && a.name.name === "size",
        );
        const sizeValue = size?.value?.type === "Literal" ? size.value.value : null;
        if (typeof sizeValue !== "string" || !sizeValue.startsWith("icon")) return;
        if (hasAttribute(opening, LABEL_ATTRIBUTES) || hasScreenReaderText(node)) return;

        // <TooltipTrigger aria-label="Close" render={<Button size="icon" />} />
        const container = node.parent;
        const attribute = container?.type === "JSXExpressionContainer" ? container.parent : null;
        const host = attribute?.type === "JSXAttribute" ? attribute.parent : null;
        if (host?.type === "JSXOpeningElement" && hasAttribute(host, LABEL_ATTRIBUTES)) return;

        context.report({ node: opening, messageId: "label", data: { size: sizeValue } });
      },
    };
  },
});

// ---------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------

const noManualNumberFormat = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Money and numbers are formatted by the helpers in src/lib/format.ts." },
    messages: {
      intl: "Don't create an Intl.NumberFormat here. Use (or add) a helper in @/lib/format.",
      toFixed:
        "Don't format numbers with toFixed(). Use formatCurrency/formatNumber from @/lib/format.",
      currency:
        "Don't format currency with toLocaleString(). Use formatCurrency from @/lib/format.",
    },
  },
  create(context) {
    const isIntlNumberFormat = (callee) =>
      callee.type === "MemberExpression" &&
      callee.object.type === "Identifier" &&
      callee.object.name === "Intl" &&
      callee.property.name === "NumberFormat";

    const checkCall = (node) => {
      const { callee } = node;
      if (isIntlNumberFormat(callee)) {
        context.report({ node, messageId: "intl" });
        return;
      }
      if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") return;
      if (callee.property.name === "toFixed") {
        context.report({ node, messageId: "toFixed" });
      }
      if (callee.property.name === "toLocaleString") {
        const options = node.arguments[1];
        const isCurrency =
          options?.type === "ObjectExpression" &&
          options.properties.some(
            (p) =>
              p.type === "Property" &&
              (p.key.name === "currency" ||
                (p.key.name === "style" && p.value.value === "currency")),
          );
        if (isCurrency) context.report({ node, messageId: "currency" });
      }
    };

    return { CallExpression: checkCall, NewExpression: checkCall };
  },
});

export default definePlugin({
  meta: { name: "design" },
  rules: {
    "icon-button-label": iconButtonLabel,
    "no-arbitrary-values": noArbitraryValues,
    "no-cursor-classes": noCursorClasses,
    "no-dark-variant": noDarkVariant,
    "no-heavy-elevation": noHeavyElevation,
    "no-manual-number-format": noManualNumberFormat,
    "no-native-scroll": noNativeScroll,
    "no-raw-colors": noRawColorsWithStyles,
    "no-raw-elements": noRawElements,
  },
});
