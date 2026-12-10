import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { MathSpec } from "@ys/core";
import { boardScript, PHYSICS_PY, renderBoard } from "../src/manim.ts";

const py = (code: string) => {
  const r = spawnSync("python3", ["-I", "-c", code], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
};
const num = (code: string) => Number(py(`import math\n${PHYSICS_PY}\n${code}`));

describe("fizik animasyonları: denklemler", () => {
  it("Kepler: günberi/günöte uzaklıkları ve eşit zamanda eşit alan", () => {
    expect(num("a,e=3.4,0.6\nx,y=orbit_pos(0,a,e)\nprint(math.hypot(x,y)/(a*(1-e)))")).toBeCloseTo(1, 9);
    expect(num("a,e=3.4,0.6\nx,y=orbit_pos(math.pi,a,e)\nprint(math.hypot(x,y)/(a*(1+e)))")).toBeCloseTo(1, 9);
    const area = (m0: number) => num(`a,e=3.4,0.6\np=[orbit_pos(${m0}+0.9*i/400,a,e) for i in range(401)]\nA=sum(0.5*abs(p[i][0]*p[i+1][1]-p[i+1][0]*p[i][1]) for i in range(400))\nprint(A/(math.pi*a*a*math.sqrt(1-e*e))*2*math.pi/0.9)`);
    expect(area(-0.45)).toBeCloseTo(1, 3); // günberi sektörü = ΔM/2π × tüm elips
    expect(area(Math.PI - 0.45)).toBeCloseTo(1, 3); // günöte sektörü aynı alan
  });
  it("Newton topu: yavaş mermi düşer, dairesel hız yörüngede kalır, daha hızlısı elips çizer", () => {
    const end = (v: number) => num(`p=cannon_path(${v})\nprint(math.hypot(*p[-1]))`);
    const minR = (v: number) => num(`p=cannon_path(${v})\nprint(min(math.hypot(*q) for q in p))`);
    expect(end(0.5)).toBeCloseTo(0.9, 6); // zemine (r=0.9) oturur
    expect(end(0.8)).toBeCloseTo(0.9, 6);
    expect(num("print(len(cannon_path(0.5)))")).toBeLessThan(num("print(len(cannon_path(0.8)))")); // daha hızlı mermi daha uzağa gider;
    expect(minR(1.0)).toBeGreaterThan(0.995); // dairesel: zemine (0.9) hiç değmez
    expect(num("p=cannon_path(1.0)\nprint(max(abs(math.hypot(*q)-1) for q in p))")).toBeLessThan(0.005);
    expect(num("p=cannon_path(1.1)\nprint(max(math.hypot(*q) for q in p))")).toBeGreaterThan(1.3);
  });
});

describe("fizik animasyonları: betik", () => {
  const spec = (scene: unknown, steps: string[] = []) => MathSpec.parse({ steps, scene });
  for (const kind of ["orbit", "cannon", "inverse_square"] as const) {
    for (const steps of [[], ["F = G \\frac{m_1 m_2}{r^2}"]]) {
      it(`${kind} ${steps.length ? "formülle" : "tek başına"} geçerli Python üretir`, () => {
        const src = boardScript(spec({ kind, label: "예시 캡션", eccentricity: 0.5 }, steps), 12, "#ffd84d");
        expect(src).toContain("class MathBoard(Scene)");
        expect(py(`import ast,sys\nast.parse(sys.stdin.read() if False else ${JSON.stringify(src)})\nprint("ok")`)).toBe("ok");
        expect(src).toContain(kind === "orbit" ? "orbit_pos" : kind === "cannon" ? "cannon_path" : "FadeIn(tags)");
        expect(src).toContain("예시 캡션");
      });
    }
  }
  it("süre toplamı çekim süresini aşmaz ve yalnız sahne yeterli bir tahtadır", async () => {
    const total = [...boardScript(spec({ kind: "orbit" }), 8, "#fff").matchAll(/run_time=([\d.]+)/g)].reduce((s, m) => s + Number(m[1]), 0);
    expect(total).toBeLessThanOrEqual(8);
    await expect(renderBoard(MathSpec.parse({}), 5, "#fff", "x")).rejects.toThrow();
  });
  it("model kodu taşımaz: şema yalnız sayı ve kısa başlık kabul eder", () => {
    expect(() => spec({ kind: "orbit", code: "import os" })).not.toThrow(); // bilinmeyen alan düşer
    expect(spec({ kind: "orbit", code: "import os" }).scene).toEqual({ kind: "orbit" });
    expect(() => spec({ kind: "evil" })).toThrow();
    expect(() => spec({ kind: "orbit", eccentricity: 5 })).toThrow();
  });
});
