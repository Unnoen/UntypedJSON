import { DeserializeObject, JsonProperty, JsonType, SerializeObject } from "../src";

describe("inheritance", () => {
  it("should deserialize inherited and own properties", () => {
    class Base {
      @JsonProperty("b", JsonType.STRING)
      public baseTest: string;
    }

    class Derived extends Base {
      @JsonProperty("d", JsonType.STRING)
      public derivedTest: string;
    }

    const deserialized = DeserializeObject({ b: "base", d: "derived" }, Derived);

    expect(deserialized).toEqual({ baseTest: "base", derivedTest: "derived" });
  });

  it("should serialize inherited and own properties", () => {
    class Base {
      @JsonProperty("b", JsonType.STRING)
      public baseTest: string;
    }

    class Derived extends Base {
      @JsonProperty("d", JsonType.STRING)
      public derivedTest: string;
    }

    const instance = new Derived();
    instance.baseTest = "base";
    instance.derivedTest = "derived";

    expect(SerializeObject(instance)).toEqual({ b: "base", d: "derived" });
  });

  it("should deserialize the base class on its own", () => {
    class Base {
      @JsonProperty("b", JsonType.STRING)
      public baseTest: string;
    }

    class Derived extends Base {
      @JsonProperty("d", JsonType.STRING)
      public derivedTest: string;
    }

    const derived = DeserializeObject({ b: "base", d: "derived" }, Derived);
    const base = DeserializeObject({ b: "base" }, Base);

    expect(derived.derivedTest).toBe("derived");
    expect(base).toEqual({ baseTest: "base" });
  });
});
