import { describe, expect, it } from "vite-plus/test";

import { nameFromFile } from "./document-name";

describe("document name", () => {
  it("names an opened document after its file, without the extension", () => {
    expect(nameFromFile("xyz.pdf")).toBe("xyz");
    expect(nameFromFile("Report v2.final.docx")).toBe("Report v2.final");
    expect(nameFromFile("notes")).toBe("notes");
  });
});
