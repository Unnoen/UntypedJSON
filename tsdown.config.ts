import { defineConfig } from "tsdown";

export default defineConfig({
  attw: true,
  clean: true,
  dts: true,
  entry: ["src/index.ts"],
  exports: true,
  format: ["esm", "cjs"],
  platform: "neutral",
  publint: true,
  sourcemap: true,
  target: "es2022",
});
