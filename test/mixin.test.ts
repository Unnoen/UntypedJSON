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

describe("mixin priority", () => {
  class Mixin {
    @JsonProperty("n", JsonType.STRING)
    public name: string;

    public label: string = "mixin";

    public speak(): string {
      return "mixin";
    }
  }

  const json = { n: "value" };

  it("should prefer methods of the host, its parents and its subclasses", () => {
    class Parent {
      public speak(): string {
        return "parent";
      }
    }

    @JsonMixin(Mixin)
    class Inheriting extends Parent {
      public undecorated: string = "";
    }

    @JsonMixin(Mixin)
    class Declaring {
      public speak(): string {
        return "host";
      }
    }

    interface Applied extends Mixin {}

    @JsonMixin(Mixin)
    class Applied {
      public undecorated: string = "";
    }

    class Subclass extends Applied {
      public override speak(): string {
        return "subclass";
      }
    }

    expect(DeserializeObject(json, Inheriting).speak()).toBe("parent");
    expect(DeserializeObject(json, Declaring).speak()).toBe("host");
    expect(DeserializeObject(json, Applied).speak()).toBe("mixin");
    expect(DeserializeObject(json, Subclass).speak()).toBe("subclass");
  });

  it("should keep the defaults of the host for undecorated fields", () => {
    @JsonMixin(Mixin)
    class Host {
      public label: string = "host";
    }

    expect(DeserializeObject(json, Host).label).toBe("host");
  });

  it("should keep the defaults of the host when the JSON has no value", () => {
    class Named {
      @JsonProperty("n", JsonType.STRING, PropertyNullability.IGNORE)
      public name: string = "mixin";
    }

    @JsonMixin(Named)
    class Nested {
      public undecorated: string = "";
    }

    @JsonMixin(Named)
    class Direct {
      public name: string = "host";
    }

    @JsonMixin(Nested)
    class Indirect {
      public name: string = "host";
    }

    @JsonMixin(Named)
    class WithSetter {
      public stored: string = "host";

      public get name(): string {
        return this.stored;
      }

      public set name(value: string) {
        this.stored = value;
      }
    }

    for (const target of [Direct, Indirect, WithSetter]) {
      expect(DeserializeObject({}, target).name).toBe("host");
      expect(DeserializeObject({ n: null }, target).name).toBe("host");
      expect(DeserializeObject({ n: "json" }, target).name).toBe("json");
      expect(SerializeObject(DeserializeObject({}, target))).toStrictEqual({ n: "host" });
    }

    interface WithoutDefault extends Named {}

    @JsonMixin(Named)
    class WithoutDefault {
      public undecorated: string = "";
    }

    expect(DeserializeObject({}, WithoutDefault).name).toBe("mixin");
  });

  it("should fill in fields the host only declares for typing", () => {
    class Computed {
      public get total(): number {
        return 5;
      }
    }

    @JsonMixin(Mixin, Computed)
    class Host {
      public name: string;

      public label: string;

      public total: number;
    }

    const host = DeserializeObject(json, Host);

    expect([host.name, host.label, host.total]).toEqual(["value", "mixin", 5]);
  });

  it("should drop a mixin property the host replaces with a method or getter", () => {
    @JsonMixin(Mixin)
    class WithMethod {
      public name(): string {
        return "host";
      }
    }

    @JsonMixin(Mixin)
    class WithGetter {
      public get name(): string {
        return "host";
      }
    }

    const withMethod = DeserializeObject({}, WithMethod);
    const withGetter = DeserializeObject({}, WithGetter);

    expect(withMethod.name()).toBe("host");
    expect(withGetter.name).toBe("host");
    expect(SerializeObject(withMethod)).toStrictEqual({});
    expect(SerializeObject(withGetter)).toStrictEqual({});
  });

  it("should assign mixin properties through a setter of the host", () => {
    @JsonMixin(Mixin)
    class Host {
      public stored: string = "";

      public get name(): string {
        return this.stored;
      }

      public set name(value: string) {
        this.stored = value.toUpperCase();
      }
    }

    const host = DeserializeObject(json, Host);

    expect(host.name).toBe("VALUE");
    expect(SerializeObject(host)).toStrictEqual({ n: "VALUE" });
  });

  it("should not require the JSON name of a property the host or its parents remap", () => {
    @JsonMixin(Mixin)
    class Host {
      @JsonProperty("h", JsonType.STRING)
      public name: string;
    }

    class Parent {
      @JsonProperty("p", JsonType.STRING)
      public name: string;
    }

    @JsonMixin(Mixin)
    class Child extends Parent {
      public undecorated: string = "";
    }

    const host = DeserializeObject({ h: "host" }, Host);
    const child = DeserializeObject({ p: "parent" }, Child);

    expect(host.name).toBe("host");
    expect(child.name).toBe("parent");
    expect(SerializeObject(host)).toStrictEqual({ h: "host" });
    expect(SerializeObject(child)).toStrictEqual({ p: "parent" });
  });

  it("should not let a mixin of the parent replace a property of the subclass", () => {
    @JsonMixin(Mixin)
    class Parent {
      public undecorated: string = "";
    }

    class Child extends Parent {
      @JsonProperty("c", JsonType.STRING)
      public name: string;
    }

    const child = DeserializeObject({ c: "child", n: "mixin" }, Child);

    expect(child.name).toBe("child");
    expect(SerializeObject(child)).toStrictEqual({ c: "child" });
  });

  it("should prefer later mixins, and mixins of the subclass over those of the parent", () => {
    class Other {
      @JsonProperty("o", JsonType.STRING)
      public name: string;

      public speak(): string {
        return "other";
      }
    }

    interface Host extends Other {}

    @JsonMixin(Mixin, Other)
    class Host {
      public undecorated: string = "";
    }

    interface Child extends Mixin {}

    @JsonMixin(Mixin)
    class Child extends Host {}

    const host = DeserializeObject({ o: "other" }, Host);
    const child = DeserializeObject(json, Child);

    expect([host.name, host.speak()]).toEqual(["other", "other"]);
    expect(SerializeObject(host)).toStrictEqual({ o: "other" });
    expect([child.name, child.speak()]).toEqual(["value", "mixin"]);
    expect(SerializeObject(child)).toStrictEqual(json);
  });

  it("should keep mapped getters and setters working around fields of the host", () => {
    class Trimmed {
      public stored: string = "";

      @JsonProperty("t", JsonType.STRING)
      public get text(): string {
        return this.stored;
      }

      public set text(value: string) {
        this.stored = value.trim();
      }
    }

    @JsonMixin(Trimmed)
    class Declared {
      public text: string;
    }

    @JsonMixin(Trimmed)
    class WithDefault {
      public text: string = "default";
    }

    for (const target of [Declared, WithDefault]) {
      const host = DeserializeObject({ t: " text " }, target);

      expect(host.text).toBe("text");
      expect(SerializeObject(host)).toStrictEqual({ t: "text" });
    }
  });
});
