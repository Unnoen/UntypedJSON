import {
  DeserializeObject,
  JsonConverter,
  JsonMixin,
  JsonOptions,
  JsonProperty,
  JsonType,
  PropertyNullability,
  SerializeObject,
} from "../../src";

describe("Standard decorators: JsonProperty", () => {
  it("should deserialize using standard decorators", () => {
    class TestClass {
      @JsonProperty("i", JsonType.NUMBER)
      public int: number;

      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const deserialized = DeserializeObject({ i: 1, t: "test" }, TestClass);

    expect(deserialized).toEqual({ int: 1, test: "test" });
  });

  it("should serialize using standard decorators", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const instance = new TestClass();
    instance.test = "test";

    expect(SerializeObject(instance)).toEqual({ t: "test" });
  });

  it("should deserialize arrays", () => {
    class TestClass {
      @JsonProperty("t", [JsonType.STRING])
      public test: string[];
    }

    const deserialized = DeserializeObject({ t: ["a", "b"] }, TestClass);

    expect(deserialized.test).toEqual(["a", "b"]);
  });

  it("should deserialize nested classes", () => {
    class Child {
      @JsonProperty("c", JsonType.STRING)
      public childTest: string;
    }

    class Parent {
      @JsonProperty("p", Child)
      public child: Child;
    }

    const deserialized = DeserializeObject({ p: { c: "nested" } }, Parent);

    expect(deserialized.child.childTest).toBe("nested");
  });

  it("should honour nullability modes", () => {
    class TestClass {
      @JsonProperty("i", JsonType.NUMBER, PropertyNullability.IGNORE)
      public ignored: number = 42;

      @JsonProperty("p", JsonType.STRING, PropertyNullability.PASS)
      public passed: string | null;
    }

    const deserialized = DeserializeObject({ i: null, p: null }, TestClass);

    expect(deserialized.ignored).toBe(42);
    expect(deserialized.passed).toBeNull();
  });

  it("should still throw for a MAP null", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    expect(() => {
      DeserializeObject({ t: null }, TestClass);
    }).toThrow("Property t is not a string. It is null.");
  });
});

describe("Standard decorators: repeated construction", () => {
  it("should register metadata once no matter how many instances are built", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const first = new TestClass();
    const second = new TestClass();
    const third = new TestClass();

    expect([first, second, third]).toHaveLength(3);

    const deserialized = DeserializeObject({ t: "test" }, TestClass);
    expect(deserialized.test).toBe("test");

    deserialized.test = "changed";
    expect(SerializeObject(deserialized)).toEqual({ t: "changed" });
  });
});

describe("Standard decorators: inheritance", () => {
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

describe("Standard decorators: JsonOptions", () => {
  it("should apply options to the class they are declared on", () => {
    @JsonOptions({ defaultNullabilityMode: PropertyNullability.IGNORE })
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const deserialized = DeserializeObject({ t: null }, TestClass);

    expect(deserialized.test).toBeUndefined();
  });

  // Documented mode difference. Standard field decorators cannot see their declaring class, so a base
  // class's properties register on the class actually being constructed and resolve against its options.
  // Under legacy decorators the base's own options would apply instead.
  it("should resolve options against the constructed class, not the declaring one", () => {
    @JsonOptions({ defaultNullabilityMode: PropertyNullability.IGNORE })
    class Parent {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    class Child extends Parent {
      @JsonProperty("t2", JsonType.STRING)
      public test2: string;
    }

    expect(() => {
      DeserializeObject({ t: null, t2: null }, Child);
    }).toThrow("Property t is not a string. It is null.");
  });
});

describe("Standard decorators: JsonMixin", () => {
  it("should mix in another class", () => {
    class Walkable {
      @JsonProperty("legs", JsonType.NUMBER)
      public legs: number;
    }

    interface Bird extends Walkable {}

    @JsonMixin(Walkable)
    class Bird {
      @JsonProperty("name", JsonType.STRING)
      public name: string;
    }

    const deserialized = DeserializeObject({ legs: 2, name: "Robin" }, Bird);

    expect(deserialized.name).toBe("Robin");
    expect(deserialized.legs).toBe(2);
  });
});

describe("Standard decorators: JsonConverter", () => {
  class PrefixConverter extends JsonConverter<string, string> {
    public Serialize(value: string): string {
      return `prefix-${value}`;
    }

    public Deserialize(value: string): string {
      return value.replace("prefix-", "");
    }
  }

  it("should round-trip through a converter", () => {
    class TestClass {
      @JsonProperty("p", PrefixConverter)
      public prefix: string;
    }

    const deserialized = DeserializeObject({ p: "prefix-value" }, TestClass);
    expect(deserialized.prefix).toBe("value");

    expect(SerializeObject(deserialized)).toEqual({ p: "prefix-value" });
  });
});

describe("Standard decorators: class-field dependent options", () => {
  it("should map class properties by name", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;

      public sameName: string = "default";
    }

    const deserialized = DeserializeObject({ sameName: "mapped", t: "test" }, TestClass, {
      mapClassProperties: true,
    });

    expect(deserialized.test).toBe("test");
    expect(deserialized.sameName).toBe("mapped");
  });

  it("should pass unknown properties when deserializing", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const deserialized = DeserializeObject({ t: "test", unknown: "kept" }, TestClass, {
      passUnknownProperties: true,
    });

    expect(Reflect.get(deserialized, "unknown")).toBe("kept");
  });

  it("should pass unknown properties when serializing", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const instance = new TestClass();
    instance.test = "test";
    Object.assign(instance, { unknown: "kept" });

    expect(SerializeObject(instance, { passUnknownProperties: true })).toEqual({
      t: "test",
      unknown: "kept",
    });
  });
});
