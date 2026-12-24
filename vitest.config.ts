import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vitest/config";

const standardDecorators = babel({
  presets: [
    {
      preset: () => ({
        plugins: [["@babel/plugin-proposal-decorators", { version: "2023-11" }]],
      }),
      rolldown: { filter: { id: /[\\/]test[\\/]/ } },
    },
  ],
});

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**"],
      provider: "v8",
    },
    projects: [
      {
        test: {
          globals: true,
          include: ["test/*.test.ts", "test/legacy/*.test.ts"],
          name: "legacy",
          provide: { decoratorMode: "legacy" },
        },
      },
      {
        plugins: [standardDecorators],
        test: {
          globals: true,
          include: ["test/*.test.ts", "test/standard/*.test.ts"],
          name: "standard",
          provide: { decoratorMode: "standard" },
        },
      },
    ],
  },
});
