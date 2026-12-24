import { inject } from "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    decoratorMode: "legacy" | "standard";
  }
}

const contexts: string[] = [];

const recordContext = (_target: unknown, context: unknown): void => {
  contexts.push(typeof context);
};

describe("decorator mode", () => {
  it("should compile the shared tests with the mode of the project", () => {
    class TestClass {
      @recordContext
      public test: string = "";
    }

    expect(new TestClass().test).toBe("");
    expect(contexts).toEqual([inject("decoratorMode") === "legacy" ? "string" : "object"]);
  });
});
