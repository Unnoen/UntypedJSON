import { ANY, BOOLEAN, JsonType, NUMBER, OBJECT, STRING } from "../src";

/**
 * Tests for the JsonType enum.
 */
describe("JsonType Tests", () => {
  it("should have the correct values", () => {
    expect(JsonType.STRING).toBe("string");
    expect(JsonType.NUMBER).toBe("number");
    expect(JsonType.BOOLEAN).toBe("boolean");
    expect(JsonType.OBJECT).toBe("object");
    expect(JsonType.ANY).toBe("any");
  });
});

/**
 * Tests for the JsonType constants.
 */
describe("JsonType Constants Tests", () => {
  it("should have the correct values", () => {
    expect(STRING).toBe("string");
    expect(NUMBER).toBe("number");
    expect(BOOLEAN).toBe("boolean");
    expect(OBJECT).toBe("object");
    expect(ANY).toBe("any");
  });
});
