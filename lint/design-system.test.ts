import { RuleTester } from "vite-plus/lint/plugins-dev";
import { describe, it } from "vite-plus/test";

import plugin from "./design-system.js";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "tsx" } } });
const rule = (name: string) => plugin.rules[name]!;

tester.run("no-raw-colors", rule("no-raw-colors"), {
  valid: [
    `<div className="bg-card text-muted-foreground border-border" />`,
    `<div className="bg-success/10 text-success" />`,
    `<div className="text-sm text-(--shiki-light)" />`,
    `const label = "bg-red-500 is how you'd say it";`,
  ],
  invalid: [
    { code: `<div className="bg-blue-500" />`, errors: [{ messageId: "palette" }] },
    { code: `<div className="hover:text-white" />`, errors: [{ messageId: "palette" }] },
    { code: `<div className={cn("p-2", ok && "border-gray-200/50")} />`, errors: 1 },
    { code: `const ROW_CLASS = "bg-[#ff0000]";`, errors: [{ messageId: "raw" }] },
    { code: `cva("", { variants: { tone: { bad: "text-[oklch(0.5_0.2_20)]" } } });`, errors: 1 },
    { code: `<div style={{ color: "#fff" }} />`, errors: [{ messageId: "raw" }] },
  ],
});

tester.run("no-dark-variant", rule("no-dark-variant"), {
  valid: [`<div className="dark:scale-0 text-sm" />`, `<div className="dark:text-sm" />`],
  invalid: [{ code: `<div className="bg-card dark:bg-background" />`, errors: 1 }],
});

tester.run("no-arbitrary-values", rule("no-arbitrary-values"), {
  valid: [
    `<div className="w-[min(440px,38vw)] aspect-[4/3] w-[30%] data-[slot=x]:p-2 h-(--titlebar-height)" />`,
  ],
  invalid: [
    { code: `<div className="p-[13px]" />`, errors: [{ messageId: "length" }] },
    { code: `<div className="h-[1.2rem]" />`, errors: [{ messageId: "length" }] },
    { code: `<div className="rounded-[7px]" />`, errors: [{ messageId: "radius" }] },
    { code: `<div className="font-[Inter]" />`, errors: [{ messageId: "font" }] },
  ],
});

tester.run("no-cursor-classes", rule("no-cursor-classes"), {
  valid: [`<div className="cursor-grab" />`],
  invalid: [{ code: `<div className="cursor-pointer" />`, errors: 1 }],
});

tester.run("no-native-scroll", rule("no-native-scroll"), {
  valid: [`<div className="overflow-hidden" />`],
  invalid: [{ code: `<div className="overflow-y-auto" />`, errors: 1 }],
});

tester.run("no-heavy-elevation", rule("no-heavy-elevation"), {
  valid: [`<div className="shadow-xs shadow-sm" />`],
  invalid: [
    { code: `<div className="shadow-xl" />`, errors: [{ messageId: "shadow" }] },
    { code: `<div className="bg-linear-to-r" />`, errors: [{ messageId: "gradient" }] },
  ],
});

tester.run("no-raw-elements", rule("no-raw-elements"), {
  valid: [`<Button>Pay</Button>`, `<div role="button" />`],
  invalid: [
    { code: `<button>Pay</button>`, errors: 1 },
    { code: `<input value="1" />`, errors: 1 },
    { code: `<table />`, errors: 1 },
  ],
});

tester.run("icon-button-label", rule("icon-button-label"), {
  valid: [
    `<Button>Pay</Button>`,
    `<Button size="icon" aria-label="Close"><IconX /></Button>`,
    `<Button size="icon" {...props} />`,
    `<Button size="icon"><IconX /><span className="sr-only">Close</span></Button>`,
    `<TooltipTrigger aria-label="Close" render={<Button size="icon-sm" />} />`,
  ],
  invalid: [
    { code: `<Button size="icon-sm"><IconX /></Button>`, errors: 1 },
    { code: `<TooltipTrigger render={<Button size="icon" />} />`, errors: 1 },
  ],
});

tester.run("no-manual-number-format", rule("no-manual-number-format"), {
  valid: [`formatCurrency(total);`, `date.toLocaleString();`],
  invalid: [
    { code: `new Intl.NumberFormat("en", {});`, errors: [{ messageId: "intl" }] },
    { code: "`$${total.toFixed(2)}`;", errors: [{ messageId: "toFixed" }] },
    {
      code: `total.toLocaleString("en", { style: "currency", currency: "USD" });`,
      errors: [{ messageId: "currency" }],
    },
  ],
});
