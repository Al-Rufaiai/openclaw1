import { describe, it, expect } from "vitest";
import { markdownToIR } from "./ir.js";

/**
 * HR (Thematic Break) Spacing Analysis
 * =====================================
 *
 * CommonMark Spec (0.31.2) Section 4.1 - Thematic Breaks:
 * - Thematic breaks (---, ***, ___) produce <hr /> in HTML
 * - "Thematic breaks do not need blank lines before or after"
 * - A thematic break can interrupt a paragraph
 *
 * HTML Output per spec:
 *   Input: "Foo\n***\nbar"
 *   HTML:  "<p>Foo</p>\n<hr />\n<p>bar</p>"
 *
 * ANALYSIS FOR PLAIN TEXT OUTPUT:
 *
 * The HR element is a block-level thematic separator. In HTML rendering,
 * it creates a visible horizontal line with implicit spacing. In plain
 * text output, we have a design choice:
 *
 * Option A: Render as visible separator (e.g., "---" or "━━━")
 * Option B: Render as extra blank lines (visual separation only)
 * Option C: Render as nothing (rely on surrounding block spacing)
 *
 * This codebase uses Option C - HRs are invisible in plain text output.
 * The surrounding paragraph blocks handle their own spacing with \n\n.
 *
 * THE BUG:
 * Current implementation: `case "hr": state.text += "\n"`
 *
 * This adds an EXTRA newline on top of paragraph spacing, causing:
 * - Para 1 ends with paragraph_close -> adds \n\n
 * - HR fires -> adds \n (BUG: unnecessary)
 * - Para 2 starts -> ...
 *
 * Result: "Para 1\n\n\nPara 2" (3 newlines = 2 blank lines)
 * Expected: "Para 1\n\nPara 2" (2 newlines = 1 blank line)
 *
 * THE FIX:
 * Remove the newline from the hr case. Change from:
 *   case "hr": state.text += "\n"; break;
 * To:
 *   case "hr": break; // No output in plain text
 */

describe("hr (thematic break) spacing", () => {
  describe("current behavior documentation", () => {
    it("just hr alone renders as empty string", () => {
      const result = markdownToIR("---");
      // HR alone produces "\n" which gets trimmed to ""
      expect(result.text).toBe("");
    });

    it("hr between paragraphs currently produces triple newline (BUG)", () => {
      const input = `Para 1

---

Para 2`;
      const result = markdownToIR(input);
      // CURRENT (buggy): "Para 1\n\n\nPara 2"
      // EXPECTED: "Para 1\n\nPara 2"
      console.log("HR between paras:", JSON.stringify(result.text));
    });

    it("hr interrupting paragraph (setext heading case)", () => {
      // Note: "Para\n---" is a setext heading in CommonMark!
      // Using *** to test actual HR behavior
      const input = `Para 1
***
Para 2`;
      const result = markdownToIR(input);
      // HR interrupts para, so: para1 closes with \n\n, hr adds \n, para2...
      console.log("HR interrupts:", JSON.stringify(result.text));
    });
  });

  describe("expected behavior (tests assert CORRECT behavior)", () => {
    it("hr between paragraphs should have exactly one blank line", () => {
      const input = `Para 1

---

Para 2`;
      const result = markdownToIR(input);
      // The correct output: standard paragraph separation (one blank line)
      expect(result.text).toBe("Para 1\n\nPara 2");
    });

    it("hr between paragraphs using *** should have exactly one blank line", () => {
      const input = `Para 1

***

Para 2`;
      const result = markdownToIR(input);
      expect(result.text).toBe("Para 1\n\nPara 2");
    });

    it("hr between paragraphs using ___ should have exactly one blank line", () => {
      const input = `Para 1

___

Para 2`;
      const result = markdownToIR(input);
      expect(result.text).toBe("Para 1\n\nPara 2");
    });

    it("consecutive hrs should produce empty output", () => {
      const input = `---
---
---`;
      const result = markdownToIR(input);
      // All HRs, no text content -> should trim to empty
      expect(result.text).toBe("");
    });

    it("hr at document end should not add trailing whitespace", () => {
      const input = `Para

---`;
      const result = markdownToIR(input);
      // Para ends with \n\n (trimmed to \n\n), HR adds nothing, trimEnd cleans up
      expect(result.text).toBe("Para");
    });

    it("hr at document start should not add leading whitespace", () => {
      const input = `---

Para`;
      const result = markdownToIR(input);
      // HR at start should be invisible, then Para
      expect(result.text).toBe("Para");
    });

    it("should never produce triple newlines regardless of hr placement", () => {
      const inputs = [
        "Para 1\n\n---\n\nPara 2",
        "Para 1\n---\nPara 2",
        "---\nPara",
        "Para\n---",
        "Para 1\n\n---\n\n---\n\nPara 2",
        "Para 1\n\n***\n\n---\n\n___\n\nPara 2",
      ];

      for (const input of inputs) {
        const result = markdownToIR(input);
        expect(result.text, `Input: ${JSON.stringify(input)}`).not.toMatch(/\n{3,}/);
      }
    });

    it("multiple consecutive hrs between paragraphs should still give one blank line", () => {
      const input = `Para 1

---

---

---

Para 2`;
      const result = markdownToIR(input);
      // Multiple HRs are all invisible, paragraph spacing remains standard
      expect(result.text).toBe("Para 1\n\nPara 2");
    });
  });

  describe("edge cases", () => {
    it("hr inside list should not affect list formatting", () => {
      // Note: CommonMark says hr takes precedence over list in some cases
      // This tests hr in a separate list item
      const input = `- Item 1
- ---
- Item 2`;
      const result = markdownToIR(input);
      // The middle item contains "---" as text (not an hr) due to list context
      // This is actually complex CommonMark parsing behavior
      console.log("HR in list:", JSON.stringify(result.text));
    });

    it("hr followed immediately by heading", () => {
      const input = `---

# Heading

Para`;
      const result = markdownToIR(input);
      // HR invisible, heading renders, para follows
      expect(result.text).not.toMatch(/\n{3,}/);
    });

    it("heading followed by hr", () => {
      const input = `# Heading

---

Para`;
      const result = markdownToIR(input);
      // Heading ends, HR invisible, para follows
      expect(result.text).not.toMatch(/\n{3,}/);
    });
  });
});
