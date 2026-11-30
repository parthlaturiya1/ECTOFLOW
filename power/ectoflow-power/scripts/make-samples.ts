// Writes samples/*.json from the core. Run: npm.cmd run samples (inside power/ectoflow-power).
import { writeFileSync, mkdirSync } from "node:fs";
import { appendAll, serialize } from "@ectoflow/core";

const dir = new URL("./samples/", import.meta.url);
mkdirSync(dir, { recursive: true });
const shared = { ts: 1000, device: "radio-1", type: "unit.status", payload: { unit: "U7", status: "ready" } };
const a = appendAll([], [shared, { ts: 2000, device: "radio-1", type: "unit.move", payload: { unit: "U7", x: 3, y: 4 } }, { ts: 4000, device: "radio-1", type: "unit.status", payload: { unit: "U7", status: "busy" } }]);
const b = appendAll([], [shared, { ts: 3000, device: "radio-2", type: "unit.move", payload: { unit: "U9", x: 8, y: 1 } }]);
const bad = JSON.parse(serialize(a));
bad[1].payload.x = 99; // edit one event after the fact: the chain no longer verifies
const put = (n: string, v: string) => writeFileSync(new URL(n, dir), v + "\n");
put("device-a.json", serialize(a));
put("device-b.json", serialize(b));
put("tampered.json", JSON.stringify(bad));
