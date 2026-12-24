import { JsonConverter, JsonProperty } from "../src";

const loadCopy = async () => {
  vi.resetModules();
  return import("../src");
};

describe("multiple copies of the library", () => {
  it("should share metadata and converters between copies", async () => {
    const first = await loadCopy();
    const second = await loadCopy();

    class UpperConverter extends first.JsonConverter<string, string> {
      public Serialize(value: string): string {
        return value.toLowerCase();
      }

      public Deserialize(value: string): string {
        return value.toUpperCase();
      }
    }

    class TestClass {
      @first.JsonProperty("a", first.JsonType.STRING)
      public plain: string;

      @second.JsonProperty("b", UpperConverter)
      public converted: string;
    }

    expect(first.JsonProperty).not.toBe(second.JsonProperty);

    const deserialized = second.DeserializeObject({ a: "a", b: "b" }, TestClass);

    expect(deserialized).toEqual({ converted: "B", plain: "a" });
    expect(first.SerializeObject(deserialized)).toStrictEqual({ a: "a", b: "b" });
  });

  it("should still reject a converter with missing methods", () => {
    const Base: any = JsonConverter;
    const Incomplete: any = class extends Base {};

    expect(() => {
      JsonProperty("t", Incomplete);
    }).toThrow("Property t uses a JsonConverter without a Serialize and/or Deserialize method.");
  });
});
