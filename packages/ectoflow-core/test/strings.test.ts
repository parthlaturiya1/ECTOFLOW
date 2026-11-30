import { describe, it, expect } from "vitest";
import { append, canonical, parseLog, LogError, type EventBody } from "../src/index";

const body = (device: string, payload: any = {}): EventBody => ({ ts: 1, device, type: "t", payload }) as EventBody;

describe("B12 string checks (J3 #7)", () => {
  it("canonical and append reject a lone surrogate", () => {
    expect(() => canonical({ a: "\ud800" })).toThrow(LogError);
    expect(() => canonical({ "\udc00": 1 })).toThrow(LogError);
    expect(() => append([], body("a", { s: "x\ud83d" }))).toThrow(LogError);
    expect(canonical({ a: "\ud83d\udc7b" })).toContain("\ud83d\udc7b");
  });
  it("append rejects an empty device", () => {
    expect(() => append([], body(""))).toThrow(LogError);
  });
  it("parseLog refuses a log with an empty device or a lone surrogate", () => {
    const good = append([], body("a"));
    const bad = JSON.stringify(good).replace('"device":"a"', '"device":""');
    expect(parseLog(bad).ok).toBe(false);
    const sur = JSON.stringify(good).replace('"device":"a"', '"device":"a\\ud800"');
    expect(parseLog(sur).ok).toBe(false);
  });
});
