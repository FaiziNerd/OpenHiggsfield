import { expect, it, vi } from "vitest";
import { tempDir } from "./helpers/temp-dir";

// The source edition: no sample pictures or clips to make placeholder results from (docs/source-edition.md).
vi.mock("@/lib/illustrated", () => ({ ILLUSTRATED: true }));
process.env.FUOBE_DATA_DIR = tempDir("fuobe-skill-check-");
process.env.COMFYUI_URL = "http://127.0.0.1:9";
process.env.OLLAMA_URL = "http://127.0.0.1:9";

const { setSetting } = await import("@/server/settings");
const { createSkill } = await import("@/server/skills");
const recipes = await import("@/server/recipes");

const recipe = {
  fuobeRecipe: 1,
  params: [{ id: "product", label: "Product photo", type: "image", required: true }],
  steps: [{ key: "cutout", kind: "generate", request: { feature: "skill", modelId: "birefnet-cloud", op: "bg-remove", inputs: { images: ["{{product}}"] } } }],
  checks: { cutout: { kind: "image" } },
};

it("checks a skill's plan and says its test run is skipped, instead of failing on a missing sample", async () => {
  setSetting("enhanceProvider", "none");
  const skill = createSkill({ name: "cut-out", title: "Cut-out", description: "Cut a product out of its photo.", body: "Cut it out." });
  recipes.saveRecipe(skill.name, recipe);
  const r = await recipes.verifyRecipe(skill.name, "demo");
  expect(r.engines.map((c) => [c.plan.ok, c.dryRun?.ok, c.dryRun?.problems])).toEqual([[true, true, []]]);
  expect(r.engines[0].dryRun?.skipped).toMatch(/unavailable in this edition/);
});

it("names what is missing in words", () => {
  expect(() => recipes.standIn("image")).toThrow(/no sample image/);
  expect(() => recipes.standIn("video")).toThrow(/no sample video/);
});
