// tests/unit/visit-beacon.test.ts
//
// VISIT BEACON CONTRACT — the one statement in src/release/portfolio.html
// that counts a real visit.
//
// The page loads a tracking image only for a real visitor on the public
// host: https on benriez.github.io, no Do Not Track opt-out ("1"), and no
// automated browser (navigator.webdriver). The statement is read from the
// page itself and run in a sandbox with stubbed location, navigator, Image
// and Date. No request leaves this process: the stubbed Image only records
// the URL it is given.

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const PAGE = readFileSync(new URL("../../src/release/portfolio.html", import.meta.url), "utf8");

const BEACON_MARK = "riezler-digital.de/brand/p/portfolio.gif";
const BEACON_URL = "https://riezler-digital.de/brand/p/portfolio.gif";
const FIXED_NOW = 1_797_000_000_000;

interface Visit {
  protocol: string;
  hostname: string;
  doNotTrack: unknown;
  webdriver: unknown;
}

const REAL_VISIT: Visit = {
  protocol: "https:",
  hostname: "benriez.github.io",
  doNotTrack: null,
  webdriver: false,
};

function beaconLines(page: string): string[] {
  return page.split("\n").filter((line) => line.includes(BEACON_MARK));
}

const STATEMENT = beaconLines(PAGE)[0] ?? "";

// Runs the statement like the browser would and returns every image URL
// that the page asked for.
function runBeacon(statement: string, visit: Visit): string[] {
  const requested: string[] = [];

  class FakeImage {
    set src(value: string) {
      requested.push(value);
    }
  }

  const sandbox = {
    location: { protocol: visit.protocol, hostname: visit.hostname },
    navigator: { doNotTrack: visit.doNotTrack, webdriver: visit.webdriver },
    Image: FakeImage,
    Date: { now: () => FIXED_NOW },
  };

  runInNewContext(statement, sandbox, { timeout: 1000 });
  return requested;
}

describe("Visit beacon statement in the page", () => {
  it("finds exactly one statement that references the beacon address", () => {
    expect(beaconLines(PAGE)).toHaveLength(1);
  });

  it("counts a real visit on the public host with one image request", () => {
    expect(runBeacon(STATEMENT, REAL_VISIT)).toEqual([`${BEACON_URL}?t=${FIXED_NOW}`]);
  });

  it("counts nothing when Do Not Track is set to '1'", () => {
    expect(runBeacon(STATEMENT, { ...REAL_VISIT, doNotTrack: "1" })).toEqual([]);
  });

  it("counts nothing for an automated browser (webdriver true)", () => {
    expect(runBeacon(STATEMENT, { ...REAL_VISIT, webdriver: true })).toEqual([]);
  });

  it("counts nothing over http", () => {
    expect(runBeacon(STATEMENT, { ...REAL_VISIT, protocol: "http:" })).toEqual([]);
  });

  it("counts nothing on 127.0.0.1", () => {
    expect(runBeacon(STATEMENT, { ...REAL_VISIT, hostname: "127.0.0.1" })).toEqual([]);
  });

  it("counts nothing on a foreign hostname", () => {
    expect(runBeacon(STATEMENT, { ...REAL_VISIT, hostname: "example.com" })).toEqual([]);
  });

  it.each([
    ["null (not set)", null],
    ["'0'", "0"],
    ["'unspecified'", "unspecified"],
  ])("counts a real visit when Do Not Track is %s", (_label, doNotTrack) => {
    expect(runBeacon(STATEMENT, { ...REAL_VISIT, doNotTrack })).toEqual([
      `${BEACON_URL}?t=${FIXED_NOW}`,
    ]);
  });
});

// Counter-check: remove one of the four conditions from the statement in
// memory. The visit that condition blocks must then be counted, so the
// condition is what keeps it out.
const CONDITIONS = [
  {
    name: "protocol https check",
    text: "location.protocol==='https:'&&",
    blockedVisit: { ...REAL_VISIT, protocol: "http:" },
  },
  {
    name: "public hostname check",
    text: "location.hostname==='benriez.github.io'&&",
    blockedVisit: { ...REAL_VISIT, hostname: "127.0.0.1" },
  },
  {
    name: "Do Not Track check",
    text: "navigator.doNotTrack!=='1'&&",
    blockedVisit: { ...REAL_VISIT, doNotTrack: "1" },
  },
  {
    name: "webdriver check",
    text: "&&!navigator.webdriver",
    blockedVisit: { ...REAL_VISIT, webdriver: true },
  },
];

describe("Counter-check: each condition is needed", () => {
  it.each(CONDITIONS)(
    "removing the $name lets its blocked visit be counted",
    ({ text, blockedVisit }) => {
      expect(STATEMENT.split(text)).toHaveLength(2);

      const mutant = STATEMENT.replace(text, "");

      expect(runBeacon(STATEMENT, blockedVisit)).toEqual([]);
      expect(runBeacon(mutant, blockedVisit)).toEqual([`${BEACON_URL}?t=${FIXED_NOW}`]);
    },
  );
});
