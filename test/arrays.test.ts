import { DeserializeObject, JsonProperty, JsonType, PropertyNullability, SerializeObject } from "../src";

class Item {
  @JsonProperty("n", JsonType.NUMBER)
  public number: number;
}

class Optional {
  @JsonProperty("t", JsonType.STRING, PropertyNullability.IGNORE)
  public text: string;
}

describe("top-level arrays", () => {
  it("should round-trip an array from an object or a string", () => {
    const json = [{ n: 1 }, { n: 2 }];

    for (const input of [json, JSON.stringify(json)]) {
      const items: Item[] = DeserializeObject(input, [Item]);

      expect(items).toHaveLength(2);
      expect(items[1]).toBeInstanceOf(Item);
      expect(items[1].number).toBe(2);
      expect(SerializeObject(items)).toStrictEqual(json);
    }
  });

  it("should support empty arrays", () => {
    expect(DeserializeObject("[]", [Item])).toStrictEqual([]);
    expect(SerializeObject([])).toStrictEqual([]);
  });

  it("should apply the options to every item", () => {
    const json = [
      { a: 1, n: 1 },
      { b: 2, n: 2 },
    ];
    const items = DeserializeObject(json, [Item], { passUnknownProperties: true });

    expect(SerializeObject(items, { passUnknownProperties: true })).toStrictEqual(json);
    expect(SerializeObject(items)).toStrictEqual([{ n: 1 }, { n: 2 }]);
  });

  it("should reject JSON that is not an array", () => {
    expect(() => DeserializeObject({ n: 1 }, [Item])).toThrow("json is not an array of Item. It is an object.");
    expect(() => DeserializeObject("null", [Item])).toThrow("json is not an array of Item. It is null.");
  });

  it("should reject items that are not objects", () => {
    expect(() => DeserializeObject([{ n: 1 }, null], [Item])).toThrow("json is not an array of Item. Item 1 is null.");
    expect(() => DeserializeObject(["{}"], [Item])).toThrow("json is not an array of Item. Item 0 is a string.");
    expect(() => DeserializeObject([[]], [Optional])).toThrow("json is not an array of Optional. Item 0 is an array.");

    const withNull: any = [null];
    expect(() => SerializeObject(withNull)).toThrow("instance is not an object. It is null.");
  });

  it("should reject anything other than one class as the type", () => {
    const deserialize: any = DeserializeObject;

    expect(() => deserialize([], [])).toThrow("The class reference must contain exactly one class.");
    expect(() => deserialize([], [Item, Optional])).toThrow("The class reference must contain exactly one class.");
  });
});

describe("arrays where a class is expected", () => {
  class Parent {
    @JsonProperty("one", Optional, PropertyNullability.IGNORE)
    public one: Optional;

    @JsonProperty("many", [Optional], PropertyNullability.IGNORE)
    public many: Optional[];
  }

  it("should be rejected", () => {
    expect(() => DeserializeObject([{ t: "a" }], Optional)).toThrow("json is an array. Use [Optional] to deserialize an array.");
    expect(() => DeserializeObject({ one: [] }, Parent)).toThrow("Property one is not an object. It is an array.");
    expect(() => DeserializeObject({ many: [[]] }, Parent)).toThrow("Property many is not an array of Optional. It is an array of array.");
  });

  it("should still be accepted by types that allow them", () => {
    class Loose {
      @JsonProperty("o", JsonType.OBJECT)
      public object: object;

      @JsonProperty("a", JsonType.ANY)
      public any: unknown;

      @JsonProperty("i")
      public inferred: number[] = [];
    }

    expect(DeserializeObject({ a: [1], i: [2], o: [3] }, Loose)).toEqual({ any: [1], inferred: [2], object: [3] });
  });
});
