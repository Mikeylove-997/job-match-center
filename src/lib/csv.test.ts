import assert from "node:assert/strict";
import test from "node:test";
import { toCsv } from "./csv";

test("toCsv escapes commas, quotes, and newlines per RFC 4180", () => {
  const csv = toCsv(["a", "b"], [
    ["plain", "with,comma"],
    ['with"quote', "line\nbreak"],
    [null, 42],
  ]);
  assert.equal(csv, 'a,b\r\nplain,"with,comma"\r\n"with""quote","line\nbreak"\r\n,42');
});

test("toCsv leaves clean fields untouched and renders null as empty", () => {
  const csv = toCsv(["x"], [["SQL and Python"], [null]]);
  assert.equal(csv, "x\r\nSQL and Python\r\n");
});
