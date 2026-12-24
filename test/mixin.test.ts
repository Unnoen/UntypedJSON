import { DeserializeObject, JsonMixin, JsonOptions, JsonProperty, JsonType, PropertyNullability, SerializeObject } from "../src";

/**
 * Tests for the JsonMixin decorator.
 */
describe("JsonMixin", () => {
  it("should mixin a class and deserialize correctly", () => {
    interface TestClass extends TestMixinClass {}

    class TestMixinClass {
      @JsonProperty("testMixin", JsonType.STRING)
      public testMixin: string;
    }

    @JsonMixin(TestMixinClass)
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    const testJson = '{"test": "test", "testMixin": "testMixin"}';

    const testClass = DeserializeObject(testJson, TestClass);

    expect(testClass.test).toBe("test");
    expect(testClass.testMixin).toBe("testMixin");
  });

  it("should mixin multiple classes and deserialize correctly", () => {
    interface TestClass extends TestMixinClass, TestMixinClass2 {}

    class TestMixinClass {
      @JsonProperty("testMixin", JsonType.STRING)
      public testMixin: string;
    }

    class TestMixinClass2 {
      @JsonProperty("testMixin2", JsonType.STRING)
      public testMixin2: string;
    }

    @JsonMixin(TestMixinClass, TestMixinClass2)
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    const testJson = '{"test": "test", "testMixin": "testMixin", "testMixin2": "testMixin2"}';

    const testClass = DeserializeObject(testJson, TestClass);

    expect(testClass.test).toBe("test");
    expect(testClass.testMixin).toBe("testMixin");
    expect(testClass.testMixin2).toBe("testMixin2");
  });

  it("should mixin an extended class and deserialize correctly", () => {
    interface TestClass extends TestMixinClass2 {}

    class TestMixinClass {
      @JsonProperty("testMixin", JsonType.STRING)
      public testMixin: string;
    }

    class TestMixinClass2 extends TestMixinClass {
      @JsonProperty("testMixin2", JsonType.STRING)
      public testMixin2: string;
    }

    @JsonMixin(TestMixinClass2)
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    const testJson = '{"test": "test", "testMixin": "testMixin", "testMixin2": "testMixin2"}';

    const testClass = DeserializeObject(testJson, TestClass);

    expect(testClass.test).toBe("test");
    expect(testClass.testMixin).toBe("testMixin");
    expect(testClass.testMixin2).toBe("testMixin2");
  });

  it("should mixin a class with a nested class property and deserialize correctly", () => {
    interface TestClass extends TestMixin {}

    class TestClassProperty {
      @JsonProperty("property", JsonType.STRING)
      public property: string;
    }

    class TestMixin {
      @JsonProperty("testMixin", TestClassProperty)
      public testMixin: TestClassProperty;
    }

    @JsonMixin(TestMixin)
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    const testJson = '{"test": "test", "testMixin": {"property": "property"}}';

    const testClass = DeserializeObject(testJson, TestClass);

    expect(testClass.test).toBe("test");
    expect(testClass.testMixin).toBeInstanceOf(TestClassProperty);
    expect(testClass.testMixin.property).toBe("property");
  });

  it("should serialize correctly", () => {
    interface TestClass extends TestMixin {}

    class TestClassProperty {
      @JsonProperty("property", JsonType.STRING)
      public property: string;
    }

    class TestMixin {
      @JsonProperty("testMixin", TestClassProperty)
      public testMixin: TestClassProperty;
    }

    @JsonMixin(TestMixin)
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    const testClass = new TestClass();
    testClass.test = "test";
    testClass.testMixin = new TestClassProperty();
    testClass.testMixin.property = "property";

    const testJson = JSON.stringify(testClass);

    expect(testJson).toBe('{"test":"test","testMixin":{"property":"property"}}');
  });

  it("should inherit functions from mixins correctly", () => {
    interface TestClass extends TestMixinClass {}

    class TestMixinClass {
      @JsonProperty("testMixin", JsonType.STRING)
      public testMixin: string;

      public get testGetter(): string {
        return "test" + this.testMixin;
      }

      public testFunction(): string {
        return "test" + this.testMixin;
      }
    }

    @JsonMixin(TestMixinClass)
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    const testJson = '{"test": "test", "testMixin": "testMixin"}';

    const testClass = DeserializeObject(testJson, TestClass);

    expect(testClass.test).toBe("test");
    expect(testClass.testMixin).toBe("testMixin");
    expect(testClass.testGetter).toBe("testtestMixin");
    expect(testClass.testFunction()).toBe("testtestMixin");
  });

  it("should mixin a class with options", () => {
    interface TestClass extends TestMixinClass {}

    @JsonOptions({
      defaultNullabilityMode: PropertyNullability.IGNORE,
    })
    class TestMixinClass {
      @JsonProperty("testMixin", JsonType.STRING)
      public testMixin: string;
    }

    @JsonMixin(TestMixinClass)
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    const testJson = '{"test": "test", "testMixin": null}';

    const testClass = DeserializeObject(testJson, TestClass);

    expect(testClass.test).toBe("test");
    expect(testClass.testMixin).toBeUndefined();
  });

  it("should not apply options to other classes when using multiple mixins", () => {
    interface TestClass extends TestMixinClass, TestMixinClass2 {}

    @JsonOptions({
      defaultNullabilityMode: PropertyNullability.IGNORE,
    })
    class TestMixinClass {
      @JsonProperty("testMixin", JsonType.STRING)
      public testMixin: string;
    }

    class TestMixinClass2 {
      @JsonProperty("testMixin2", JsonType.STRING)
      public testMixin2: string;
    }

    @JsonMixin(TestMixinClass, TestMixinClass2)
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    const testJson = '{"test": "test", "testMixin": null, "testMixin2": "testMixin2"}';
    const testClass = DeserializeObject(testJson, TestClass);

    expect(testClass.test).toBe("test");
    expect(testClass.testMixin).toBeUndefined();
    expect(testClass.testMixin2).toBe("testMixin2");

    const testJson2 = '{"test": "test", "testMixin": null, "testMixin2": null}';

    expect(() => {
      return DeserializeObject(testJson2, TestClass);
    }).toThrow("Property testMixin2 is not a string. It is null.");
  });

  it("should work with multiple decorators on one class", () => {
    interface TestClass extends TestMixinClass {}

    class TestMixinClass {
      @JsonProperty("testMixin", JsonType.STRING)
      public testMixin: string;
    }

    @JsonOptions({
      defaultNullabilityMode: PropertyNullability.IGNORE,
    })
    @JsonMixin(TestMixinClass)
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    const testJson = '{"test": null, "testMixin": "testMixin"}';

    const testClass = DeserializeObject(testJson, TestClass);

    expect(testClass.test).toBeUndefined();
    expect(testClass.testMixin).toBe("testMixin");
  });
});

describe("JsonMixin serialization", () => {
  it("should round-trip mixin properties, including inherited ones", () => {
    class Animal {
      @JsonProperty("a", JsonType.NUMBER)
      public age: number;
    }

    class Walkable extends Animal {
      @JsonProperty("l", JsonType.NUMBER)
      public legs: number;
    }

    interface Bird extends Walkable {}

    @JsonMixin(Walkable)
    class Bird {
      @JsonProperty("n", JsonType.STRING)
      public name: string;
    }

    const json = { a: 3, l: 2, n: "Robin" };

    expect(SerializeObject(DeserializeObject(json, Bird))).toStrictEqual(json);
    expect(SerializeObject(DeserializeObject(json, Bird), { passUnknownProperties: true })).toStrictEqual(json);
  });

  it("should serialize mixin properties on an instance that was never deserialized", () => {
    class Walkable {
      @JsonProperty("l", JsonType.NUMBER)
      public legs: number;
    }

    interface Bird extends Walkable {}

    @JsonMixin(Walkable)
    class Bird {
      @JsonProperty("n", JsonType.STRING)
      public name: string;
    }

    const bird = new Bird();
    bird.name = "Robin";
    bird.legs = 2;

    expect(SerializeObject(bird)).toStrictEqual({ l: 2, n: "Robin" });
  });

  it("should not fail when a nested mixin property was never set", () => {
    class Wing {
      @JsonProperty("s", JsonType.NUMBER)
      public span: number;
    }

    class Flyable {
      @JsonProperty("w", Wing)
      public wing: Wing;
    }

    interface Bird extends Flyable {}

    @JsonMixin(Flyable)
    class Bird {
      @JsonProperty("n", JsonType.STRING)
      public name: string = "Robin";
    }

    expect(SerializeObject(new Bird())).toStrictEqual({ n: "Robin" });
  });
});

describe("inherited mixin members", () => {
  class Animal {
    public stored: string = "";

    public describe(): string {
      return "animal";
    }

    public move(): string {
      return "animal";
    }

    public toString(): string {
      return "animal string";
    }

    @JsonProperty("n", JsonType.STRING)
    public get name(): string {
      return this.stored;
    }

    public set name(value: string) {
      this.stored = value.trim();
    }
  }

  class Bird extends Animal {
    public override move(): string {
      return "bird";
    }
  }

  class Parrot extends Bird {
    public talk(): string {
      return "parrot";
    }
  }

  class Swimmer {
    public swim(): string {
      return "swimmer";
    }
  }

  @JsonMixin(Swimmer)
  class Diver {
    public dive(): string {
      return "diver";
    }
  }

  it("should copy members the mixin inherits, preferring the nearest override", () => {
    interface Host extends Parrot {}

    @JsonMixin(Parrot)
    class Host {
      public undecorated: string = "";
    }

    const host = DeserializeObject({ n: " Polly " }, Host);

    expect(host.talk()).toBe("parrot");
    expect(host.move()).toBe("bird");
    expect(host.describe()).toBe("animal");
    expect(host.toString()).toBe("animal string");
    expect(host.name).toBe("Polly");
    expect(SerializeObject(host)).toStrictEqual({ n: "Polly" });
  });

  it("should not replace members of the host or its parents", () => {
    class HostParent {
      public describe(): string {
        return "host parent";
      }
    }

    interface Host extends Parrot {}

    @JsonMixin(Parrot)
    class Host extends HostParent {
      public move(): string {
        return "host";
      }
    }

    const host = DeserializeObject({ n: "Polly" }, Host);

    expect(host.move()).toBe("host");
    expect(host.describe()).toBe("host parent");
  });

  it("should copy members the mixin gets from its own mixins", () => {
    interface Host extends Diver, Swimmer {}

    @JsonMixin(Diver)
    class Host {
      public undecorated: string = "";
    }

    const host = DeserializeObject({}, Host);

    expect(host.dive()).toBe("diver");
    expect(host.swim()).toBe("swimmer");
  });
});
