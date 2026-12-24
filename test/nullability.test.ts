import { DeserializeObject, JsonConverter, JsonOptions, JsonProperty, JsonType, PropertyNullability, SerializeObject } from "../src";
import { PrefixConverter } from "./fixtures";

/**
 * Tests for the JsonProperty nullability.
 */
describe("JsonProperty Nullability Tests", () => {
  it("should throw an error when deserializing a property with null value and nullability set to map", () => {
    class TestClass {
      @JsonProperty("i", JsonType.NUMBER)
      public int: number;

      @JsonProperty("t", JsonType.STRING, PropertyNullability.MAP)
      public test: string;
    }

    expect(() => {
      return DeserializeObject(
        {
          i: 1,
          t: null,
        },
        TestClass,
      );
    }).toThrow("Property t is not a string. It is null.");
  });

  it("should not throw an error when deserializing a property with null value and nullability set to ignore", () => {
    class TestClass {
      @JsonProperty("i", JsonType.NUMBER)
      public int: number;

      @JsonProperty("t", JsonType.STRING, PropertyNullability.IGNORE)
      public test: string;
    }

    expect(() => {
      return DeserializeObject(
        {
          i: 1,
          t: null,
        },
        TestClass,
      );
    }).not.toThrow();
  });

  it("should not throw an error when deserializing a property not present in the class and nullability set to ignore", () => {
    class TestClass {
      @JsonProperty("i", JsonType.NUMBER)
      public int: number;

      @JsonProperty("t", JsonType.STRING, PropertyNullability.IGNORE)
      public test: string;
    }

    expect(() => {
      return DeserializeObject(
        {
          i: 1,
        },
        TestClass,
      );
    }).not.toThrow();
  });

  it("should use the default value when deserializing a property not present in the JSON and nullability set to ignore", () => {
    class TestClass {
      @JsonProperty("i", JsonType.NUMBER)
      public int: number;

      @JsonProperty("t", JsonType.STRING, PropertyNullability.IGNORE)
      public test: string = "test";
    }

    const testJson = DeserializeObject(
      {
        i: 1,
      },
      TestClass,
    );

    expect(testJson).toEqual({
      int: 1,
      test: "test",
    });
  });

  it("should deserialize an array property with a default value if nullability is set to ignore", () => {
    class TestClass {
      @JsonProperty("t", [JsonType.STRING], PropertyNullability.IGNORE)
      public test: string[] = ["test"];
    }

    const testJson = DeserializeObject({}, TestClass);

    expect(testJson).toEqual({
      test: ["test"],
    });
  });

  it("should throw an error if the property is not defined in the JSON", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    expect(() => {
      DeserializeObject({}, TestClass);
    }).toThrow("Property t is not defined in the JSON.");
  });
});

describe("JsonProperty", () => {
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

describe("defaultNullabilityMode", () => {
  it("should apply when serializing a class that was never deserialized", () => {
    @JsonOptions({ defaultNullabilityMode: PropertyNullability.IGNORE })
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string | null = null;
    }

    expect(SerializeObject(new TestClass())).toStrictEqual({});
  });

  it("should use the most derived declaration of an overridden property", () => {
    class Parent {
      @JsonProperty("p", JsonType.STRING)
      public test: string;
    }

    class Child extends Parent {
      @JsonProperty("c", JsonType.STRING)
      public override test: string = "";
    }

    DeserializeObject({ p: "parent" }, Parent);
    const child = DeserializeObject({ c: "child" }, Child);

    expect(child.test).toBe("child");
    expect(SerializeObject(child)).toStrictEqual({ c: "child" });
  });
});

describe("null handling", () => {
  class UpperConverter extends JsonConverter<string, string> {
    public Serialize(value: string): string {
      return value.toLowerCase();
    }

    public Deserialize(value: string): string {
      return value.toUpperCase();
    }
  }

  class Child {
    @JsonProperty("c", JsonType.STRING)
    public child: string;
  }

  class Parent {
    @JsonProperty("one", Child, PropertyNullability.IGNORE)
    public one: Child;

    @JsonProperty("many", [Child], PropertyNullability.IGNORE)
    public many: Child[];

    @JsonProperty("converted", [UpperConverter], PropertyNullability.IGNORE)
    public converted: string[];
  }

  class Unset {
    @JsonProperty("one", Child)
    public one: Child | null;

    @JsonProperty("many", [Child])
    public many: Array<Child | null>;

    @JsonProperty("converted", [UpperConverter])
    public converted: string[];
  }

  it("should reject null JSON", () => {
    expect(() => {
      DeserializeObject("null", Child);
    }).toThrow("json is not an object or string. It is null.");
  });

  it("should reject serializing null", () => {
    expect(() => {
      Reflect.apply(SerializeObject, undefined, [null]);
    }).toThrow("instance is not an object. It is null.");
  });

  it("should reject null items in an array of classes", () => {
    expect(() => {
      DeserializeObject({ many: [{ c: "a" }, null] }, Parent);
    }).toThrow("Property many is not an array of Child. It is an array of null.");
  });

  it("should reject a value that is not an array for an array of converters", () => {
    expect(() => {
      DeserializeObject({ converted: "a" }, Parent);
    }).toThrow("Property converted is not an array. It is a string.");
  });

  it("should ignore null arrays when the property allows it", () => {
    expect(DeserializeObject({ converted: null, many: null, one: null }, Parent)).toEqual({});
  });

  it("should serialize unset nested classes and arrays as undefined", () => {
    expect(SerializeObject(new Unset())).toStrictEqual({ converted: undefined, many: undefined, one: undefined });
  });

  it("should serialize null nested classes and items as null", () => {
    const child = new Child();
    child.child = "a";

    const instance = new Unset();
    instance.one = null;
    instance.many = [child, null];
    instance.converted = ["A"];

    expect(SerializeObject(instance)).toStrictEqual({ converted: ["a"], many: [{ c: "a" }, null], one: null });
  });
});
