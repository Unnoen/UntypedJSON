import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    babel({
      presets: [
        {
          preset: () => ({
            plugins: [["@babel/plugin-proposal-decorators", { version: "2023-11" }]],
          }),
          rolldown: { filter: { id: /[\\/]test[\\/]standard[\\/]/ } },
        },
      ],
    }),
  ],
  test: {
    coverage: {
      include: ["src/**"],
      provider: "v8",
    },
    globals: true,
  },
});
