import { DeserializeObject, JsonConverter, JsonProperty, JsonType, PropertyNullability, SerializeObject } from "../src";

class PrefixConverter extends JsonConverter<string, string> {
  public Serialize(value: string): string {
    return `prefix-${value}`;
  }

  public Deserialize(value: string): string {
    return value.replace("prefix-", "");
  }
}

class ShoutingPrefixConverter extends PrefixConverter {
  public override Serialize(value: string): string {
    return `prefix-${value.toUpperCase()}`;
  }
}

describe("JsonConverter serialization", () => {
  it("should call Serialize, not Deserialize, when serializing", () => {
    class TestClass {
      @JsonProperty("p", PrefixConverter)
      public prefix: string;
    }

    const instance = new TestClass();
    instance.prefix = "value";

    expect(SerializeObject(instance)).toEqual({
      p: "prefix-value",
    });
  });

  it("should round-trip through a converter", () => {
    class TestClass {
      @JsonProperty("p", PrefixConverter)
      public prefix: string;
    }

    const deserialized = DeserializeObject('{"p": "prefix-value"}', TestClass);
    expect(deserialized.prefix).toBe("value");

    expect(SerializeObject(deserialized)).toEqual({
      p: "prefix-value",
    });
  });

  it("should not write the converted value back onto the source object", () => {
    class TestClass {
      @JsonProperty("p", PrefixConverter)
      public prefix: string;
    }

    const instance = new TestClass();
    instance.prefix = "value";

    SerializeObject(instance);

    expect(instance.prefix).toBe("value");
  });

  it("should name the converter when a MAP-mode converter property is null", () => {
    class TestClass {
      @JsonProperty("p", PrefixConverter)
      public prefix: string;
    }

    expect(() => {
      DeserializeObject({ p: null }, TestClass);
    }).toThrow("Property p is not a PrefixConverter. It is null.");
  });

  it("should detect a converter that extends another converter", () => {
    class TestClass {
      @JsonProperty("p", ShoutingPrefixConverter)
      public prefix: string;
    }

    const instance = new TestClass();
    instance.prefix = "value";

    expect(SerializeObject(instance)).toEqual({
      p: "prefix-VALUE",
    });
  });
});

describe("JsonConverter arrays", () => {
  it("should deserialize an array of converted values", () => {
    class TestClass {
      @JsonProperty("p", [PrefixConverter])
      public prefixes: string[];
    }

    const deserialized = DeserializeObject('{"p": ["prefix-one", "prefix-two"]}', TestClass);

    expect(deserialized.prefixes).toEqual(["one", "two"]);
  });

  it("should serialize an array of converted values", () => {
    class TestClass {
      @JsonProperty("p", [PrefixConverter])
      public prefixes: string[];
    }

    const instance = new TestClass();
    instance.prefixes = ["one", "two"];

    expect(SerializeObject(instance)).toEqual({
      p: ["prefix-one", "prefix-two"],
    });
  });
});

describe("PropertyNullability.PASS", () => {
  it("should pass a null value through without throwing", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING, PropertyNullability.PASS)
      public test: string;
    }

    const deserialized = DeserializeObject({ t: null }, TestClass);

    expect(deserialized.test).toBeNull();
  });

  it("should pass an undefined value through without throwing", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING, PropertyNullability.PASS)
      public test: string;
    }

    const deserialized = DeserializeObject({ t: undefined }, TestClass);

    expect(deserialized.test).toBeUndefined();
  });

  it("should pass null through for a nested class property", () => {
    class Child {
      @JsonProperty("c", JsonType.STRING)
      public childTest: string;
    }

    class Parent {
      @JsonProperty("p", Child, PropertyNullability.PASS)
      public child: Child;
    }

    const deserialized = DeserializeObject({ p: null }, Parent);

    expect(deserialized.child).toBeNull();
  });

  it("should serialize a null value as null", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING, PropertyNullability.PASS)
      public test: string | null = null;
    }

    expect(SerializeObject(new TestClass())).toEqual({
      t: null,
    });
  });
});

describe("PropertyNullability.IGNORE", () => {
  it("should skip a null nested class property and keep the default", () => {
    class Child {
      @JsonProperty("c", JsonType.STRING)
      public childTest: string;
    }

    class Parent {
      @JsonProperty("p", Child, PropertyNullability.IGNORE)
      public child: Child | null = null;
    }

    const deserialized = DeserializeObject({ p: null }, Parent);

    expect(deserialized.child).toBeNull();
  });

  it("should skip a null converter property rather than running the converter", () => {
    class TestClass {
      @JsonProperty("p", PrefixConverter, PropertyNullability.IGNORE)
      public prefix: string = "default";
    }

    const deserialized = DeserializeObject({ p: null }, TestClass);

    expect(deserialized.prefix).toBe("default");
  });
});
