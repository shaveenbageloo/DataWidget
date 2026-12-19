import assert from "node:assert/strict";
import { parseBuckets, totals } from "./parse.js";

const sample = `
Anytime data
3.2 GB remaining of 10 GB
Expires 15 Jan 2027
Night data
1,5 GB of 5 GB
Valid until 15 Jan 2027
Promo: get 20GB for R129
Roaming
500 MB used
`;

const b = parseBuckets(sample, "left");
assert.equal(b.length, 3);
assert.equal(b[0]!.name, "Anytime data");
assert.equal(b[0]!.leftMB, 3276.8);
assert.equal(b[0]!.totalMB, 10240);
assert.equal(b[0]!.expires, "15 Jan 2027");
assert.equal(b[1]!.leftMB, 1536);
assert.equal(b[2]!.usedMB, 500);

const u = parseBuckets("Data 1.2 GB of 10 GB", "used");
assert.equal(u[0]!.usedMB, 1228.8);
assert.equal(u[0]!.leftMB, 9011.2);

// Card layout: amount on its own line, label below it
const card = parseBuckets("Airtime remaining\nR0.00\n12.34 GB\nData\nRecharge\nMinutes", "left");
assert.equal(card.length, 1);
assert.equal(card[0]!.name, "Data");
assert.equal(card[0]!.leftMB, 12636.2);
// A bare amount with no "Data" label below it is ignored
assert.equal(parseBuckets("12.34 GB\nRecharge", "left").length, 0);

const t = totals(b);
assert.equal(t.totalGB, 15);
console.log("parse tests passed", t);
