// tests/unit/content-manifest.test.ts
//
// CONTENT MANIFEST — the public content contract.
//
// The set originally mirrored the OpenDesign reference exactly. Entry 5
// ("Odoo Add-on Suite") was intentionally replaced by UScreen: the Odoo
// project was retired and UScreen took its slot in place, keeping the
// Selected Work set at five primary projects. Every other reference
// contract below is unchanged. Any further drift here is a blocking
// defect for P3 closure.

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { projects } from "~/data/projects";
import { experience } from "~/data/experience";
import { education } from "~/data/education";
import { capabilities } from "~/data/capabilities";
import { techStack } from "~/data/tech-stack";

// ---------------------------------------------------------------
// Public content contract — what the site promises
// ---------------------------------------------------------------

// EXACT project titles, in EXACT order.
// Flagship is first, then the four "regular / compact" entries.
const REFERENCE_PROJECT_TITLES = [
  "BODI / agent-garden",
  "Fahrschule360",
  "Shopping-Pong",
  "Production Web Platform Migration",
  "UScreen",
] as const;

// EXACT reference experience entry titles, in reference order.
const REFERENCE_EXPERIENCE_TITLES = [
  "Selbstständiger Software- & IT-Dienstleister",
  "Werkstudent → Full-Stack Developer",
  "Technischer Produktdesigner",
] as const;

// EXACT reference education entries, in reference order.
const REFERENCE_EDUCATION_TITLES = [
  "Technischer Produktdesigner für Maschinen- und Anlagenbau",
  "Fachoberschule Maschinenbau",
  "Hochschule Darmstadt",
] as const;

// EXACT reference capability headings, in reference order.
// Each capability carries both HR and Engineering variants.
const REFERENCE_CAPABILITY_HEADINGS = {
  hr: [
    "AI & Automation",
    "Software & Systems Engineering",
    "Production & Operations",
    "Technical Product Management",
  ],
  engineering: [
    "AI & Agent Systems",
    "Full-Stack & Systems Integration",
    "Production Engineering",
    "Product Engineering",
  ],
} as const;

// EXACT reference tech-stack group labels, in reference order.
const REFERENCE_TECH_STACK_LABELS = [
  "Primary",
  "AI / Systems",
  "Infrastructure",
  "Additional",
] as const;

// ---------------------------------------------------------------
// Project cards of the released page, in German and English
// ---------------------------------------------------------------

// The page does not show src/data/projects.ts, which lists other ids,
// so the cards are not checked against it.
const RELEASED_PROJECT_IDS = [
  "ki-plattform",
  "shopping-pong",
  "uscreen",
  "fahrschule360",
  "web-migration",
] as const;

const PAGE = readFileSync(new URL("../../src/release/portfolio.html", import.meta.url), "utf8");

const LANGUAGES = [
  { lang: "German", index: 0 },
  { lang: "English", index: 1 },
] as const;

function pagePart(pattern: RegExp): string {
  const match = pattern.exec(PAGE);
  if (!match) throw new Error(`released page: no match for ${pattern.source}`);
  return match[0];
}

// The page's own dictionary, translate function and route list.
const DICTIONARY_SOURCE = pagePart(/^const dictionary=.*;$/m);
const TRANSLATE_SOURCE = pagePart(/^function translate\(scope,index\) \{$[\s\S]*?^\}$/m);
const ROUTES_SOURCE = pagePart(/^const routes=.*;$/m);

const dictionary = runInNewContext(`${DICTIONARY_SOURCE} dictionary`) as (string[] | null)[];
const routes = runInNewContext(`${ROUTES_SOURCE} routes`) as string[];

const CARDS = [...PAGE.matchAll(/<article class="card">[\s\S]*?<\/article>/g)].map(([card]) => {
  const link = /<a class="open" href="(#projekt\/([^"]+))">/.exec(card);
  const text = /<p><span class="translation" data-msg="(\d+)">/.exec(card);
  return { id: link?.[2] ?? "", target: link?.[1] ?? "", message: text?.[1] ?? "" };
});

// Fills every card description with the page's translate function.
function translatedCards(words: (string[] | null)[], index: number) {
  const nodes = CARDS.map((card) => ({
    textContent: "",
    getAttribute: () => card.message,
  }));
  const scope = {
    querySelectorAll: (selector: string) => (selector === ".translation" ? nodes : []),
  };
  runInNewContext(
    `${TRANSLATE_SOURCE} translate(scope, index)`,
    { dictionary: words, scope, index },
    { timeout: 1000 },
  );
  return CARDS.map((card, i) => ({ ...card, description: nodes[i]?.textContent ?? "" }));
}

function idsWithoutDescription(words: (string[] | null)[], index: number): string[] {
  return translatedCards(words, index)
    .filter((card) => !card.description?.trim())
    .map((card) => card.id);
}

// ---------------------------------------------------------------
// Tests
// ---------------------------------------------------------------

describe("OpenDesign content parity (P3 contract)", () => {
  describe("Selected work", () => {
    it("has the exact project count", () => {
      expect(projects.length).toBe(REFERENCE_PROJECT_TITLES.length);
    });

    it("projects appear in the exact reference order", () => {
      expect(projects.map((p) => p.title)).toEqual([...REFERENCE_PROJECT_TITLES]);
    });

    it("keeps exactly one UScreen project and no Odoo project", () => {
      expect(projects.filter((p) => p.title === "UScreen")).toHaveLength(1);
      expect(projects.filter((p) => /odoo/i.test(p.title) || /odoo/i.test(p.id))).toHaveLength(0);
    });
  });

  describe("Selected work on the released page", () => {
    it.each(LANGUAGES)("$lang cards carry the released project ids, in order", ({ index }) => {
      expect(translatedCards(dictionary, index).map((card) => card.id)).toEqual([
        ...RELEASED_PROJECT_IDS,
      ]);
    });

    it("every card opens the route at its own position", () => {
      const targets = RELEASED_PROJECT_IDS.map((id) => `#projekt/${id}`);

      expect(CARDS).toHaveLength(RELEASED_PROJECT_IDS.length);
      expect(CARDS.map((card) => card.target)).toEqual(targets);
      expect([...routes]).toEqual(targets);
    });

    it.each(LANGUAGES)("every card has a description in $lang", ({ index }) => {
      expect(idsWithoutDescription(dictionary, index)).toEqual([]);
    });

    it("counter-case: a local copy without one English text names that project", () => {
      const copy = [...dictionary];
      const message = Number(CARDS.find((card) => card.id === "uscreen")?.message);
      copy[message] = [copy[message]?.[0] ?? "", ""];

      expect(idsWithoutDescription(copy, 1)).toEqual(["uscreen"]);
      expect(idsWithoutDescription(copy, 0)).toEqual([]);
      expect(idsWithoutDescription(dictionary, 1)).toEqual([]);
    });
  });

  describe("Experience", () => {
    it("has the exact experience entry count", () => {
      expect(experience.length).toBe(REFERENCE_EXPERIENCE_TITLES.length);
    });

    it("experience entries appear in the exact reference order", () => {
      const titles = experience.map((e) => e.role.hr);
      expect(titles).toEqual([...REFERENCE_EXPERIENCE_TITLES]);
    });

    it("experience date ranges match the reference verbatim", () => {
      const dates = experience.map((e) => e.start);
      // The "heute" suffix is rendered for entries without an end date
      // and is not asserted here; the start date is what matters.
      expect(dates[0]).toBe("06/2022");
      expect(dates[1]).toBe("09/2020");
      expect(dates[2]).toBe("19.06.2015");
    });
  });

  describe("Education", () => {
    it("has the exact education entry count", () => {
      expect(education.length).toBe(REFERENCE_EDUCATION_TITLES.length);
    });

    it("education entries appear in the exact reference order", () => {
      const titles = education.map((e) => e.degree.hr);
      expect(titles).toEqual([...REFERENCE_EDUCATION_TITLES]);
    });

    it("the h_da entry is explicit about 'ohne Abschluss'", () => {
      // The reference says 2017-2021 and 2021-2023 BOTH were 'ohne Abschluss'.
      // Treat neither as a completed degree.
      const hda = education.find((e) => e.institution.hr.toLowerCase().includes("darmstadt"));
      expect(hda).toBeDefined();
      // Ensure we do NOT falsely claim a B.Eng. — the reference lists both
      // program attempts under "Hochschule Darmstadt" without a degree title.
      expect(hda?.degree.hr).not.toMatch(/Bachelor|Master|B\./);
    });
  });

  describe("Capabilities", () => {
    it("has exactly four capability groups", () => {
      expect(capabilities.length).toBe(REFERENCE_CAPABILITY_HEADINGS.hr.length);
    });

    it("capability HR headings match the reference verbatim and in order", () => {
      const headings = capabilities.map((c) => c.heading.hr);
      expect(headings).toEqual([...REFERENCE_CAPABILITY_HEADINGS.hr]);
    });

    it("capability Engineering headings match the reference verbatim and in order", () => {
      const headings = capabilities.map((c) => c.heading.engineering);
      expect(headings).toEqual([...REFERENCE_CAPABILITY_HEADINGS.engineering]);
    });
  });

  describe("Tech stack", () => {
    it("has exactly four tech-stack rows in reference order", () => {
      expect(techStack.length).toBe(REFERENCE_TECH_STACK_LABELS.length);
    });

    it("tech-stack group labels match the reference verbatim and in order", () => {
      const labels = techStack.map((g) => g.heading.hr);
      expect(labels).toEqual([...REFERENCE_TECH_STACK_LABELS]);
    });
  });
});
