import { describe, expect, it } from "vite-plus/test";

import { toCsv, toJson, type ExportSheet } from "./export";

const sheet = (records: ExportSheet["records"]): ExportSheet => ({
  keys: ["name", "amount"],
  headers: ["Name", "Amount"],
  records,
});

describe("toCsv", () => {
  it("starts with a UTF-8 BOM and uses CRLF line ends", () => {
    const csv = toCsv(sheet([["Chai", 20]]));
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toBe("﻿Name,Amount\r\nChai,20\r\n");
  });

  it("quotes commas, quotes and newlines", () => {
    const csv = toCsv(
      sheet([
        ['Tea, "masala"', 1],
        ["two\nlines", 2],
      ]),
    );
    expect(csv).toContain('"Tea, ""masala""",1');
    expect(csv).toContain('"two\nlines",2');
  });

  it("keeps non-Latin text and currency symbols as is", () => {
    expect(toCsv(sheet([["चाय ₹", 1]]))).toContain("चाय ₹,1");
  });

  it("writes empty cells for null and neutralises formula-like text", () => {
    const csv = toCsv(
      sheet([
        [null, 1],
        ["=SUM(A1:A9)", -5],
        ["@cmd", null],
      ]),
    );
    expect(csv).toContain("\r\n,1\r\n");
    expect(csv).toContain("'=SUM(A1:A9),-5");
    expect(csv).toContain("'@cmd,");
  });
});

describe("toJson", () => {
  it("writes objects keyed by column id", () => {
    expect(
      JSON.parse(
        toJson(
          sheet([
            ["Chai", 20],
            ["Coffee", null],
          ]),
        ),
      ),
    ).toEqual([
      { name: "Chai", amount: 20 },
      { name: "Coffee", amount: null },
    ]);
  });
});
