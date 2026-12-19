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

const t = totals(b);
assert.equal(t.totalGB, 15);
console.log("parse tests passed", t);
