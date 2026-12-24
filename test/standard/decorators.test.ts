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

describe("Standard decorators: defaultNullabilityMode", () => {
  it("should apply when serializing a class that was never deserialized", () => {
    @JsonOptions({ defaultNullabilityMode: PropertyNullability.IGNORE })
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string | null = null;
    }

    expect(SerializeObject(new TestClass())).toStrictEqual({});
  });

  it("should not depend on whether the parent was deserialized first", () => {
    class Parent {
      @JsonProperty("t", JsonType.STRING)
      public test: string | null;
    }

    @JsonOptions({ defaultNullabilityMode: PropertyNullability.IGNORE })
    class Child extends Parent {
      @JsonProperty("c", JsonType.STRING)
      public child: string;
    }

    const attempt = () => {
      return DeserializeObject({ c: null, t: null }, Child);
    };

    DeserializeObject({ t: "test" }, Parent);
    expect(attempt().test).toBeUndefined();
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

describe("Standard decorators: JsonMixin serialization", () => {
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

describe("Standard decorators: passUnknownProperties from JsonOptions", () => {
  it("should apply when serializing", () => {
    @JsonOptions({ passUnknownProperties: true })
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const deserialized = DeserializeObject({ t: "test", unknown: "kept" }, TestClass);

    expect(SerializeObject(deserialized)).toStrictEqual({ t: "test", unknown: "kept" });
  });

  it("should write updated values when a property is inherited", () => {
    class Parent {
      @JsonProperty("p", JsonType.STRING)
      public parent: string;
    }

    @JsonOptions({ passUnknownProperties: true })
    class Child extends Parent {
      @JsonProperty("c", JsonType.STRING)
      public child: string;
    }

    const deserialized = DeserializeObject({ c: "child", p: "old", unknown: "kept" }, Child);
    deserialized.parent = "new";

    expect(SerializeObject(deserialized)).toStrictEqual({ c: "child", p: "new", unknown: "kept" });
  });
});

describe("Standard decorators: passUnknownProperties when deserializing", () => {
  it("should not copy the JSON names of inherited properties", () => {
    class Parent {
      @JsonProperty("p", JsonType.STRING)
      public parent: string;
    }

    class Child extends Parent {
      @JsonProperty("c", JsonType.STRING)
      public child: string;
    }

    DeserializeObject({ p: "parent" }, Parent);
    const deserialized = DeserializeObject({ c: "child", p: "parent", unknown: "kept" }, Child, { passUnknownProperties: true });

    expect(deserialized).toEqual({ child: "child", parent: "parent", unknown: "kept" });
  });

  it("should not copy the JSON names of mixin or host properties", () => {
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

    const deserialized = DeserializeObject({ l: 2, n: "Robin", unknown: "kept" }, Bird, { passUnknownProperties: true });

    expect(deserialized).toEqual({ legs: 2, name: "Robin", unknown: "kept" });
  });

  it("should honour the option when it is set on a mixin", () => {
    @JsonOptions({ passUnknownProperties: true })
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

    const deserialized = DeserializeObject({ l: 2, n: "Robin", unknown: "kept" }, Bird);

    expect(deserialized).toEqual({ legs: 2, name: "Robin", unknown: "kept" });
  });

  it("should not overwrite a mapped property with an unknown one of the same name", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const deserialized = DeserializeObject({ t: "mapped", test: "unknown" }, TestClass, { passUnknownProperties: true });

    expect(deserialized.test).toBe("mapped");
  });
});

describe("Standard decorators: mapClassProperties with inheritance", () => {
  it("should not require the class name of an inherited property", () => {
    class Parent {
      @JsonProperty("p", JsonType.STRING)
      public parent: string;
    }

    class Child extends Parent {
      @JsonProperty("c", JsonType.STRING)
      public child: string;

      public sameName: string = "default";
    }

    const deserialized = DeserializeObject({ c: "child", p: "parent", sameName: "mapped" }, Child, { mapClassProperties: true });

    expect(deserialized).toEqual({ child: "child", parent: "parent", sameName: "mapped" });
  });

  it("should work when the option is set on the parent", () => {
    @JsonOptions({ mapClassProperties: true })
    class Parent {
      @JsonProperty("p", JsonType.STRING)
      public parent: string;

      public sameName: string = "default";
    }

    class Child extends Parent {
      @JsonProperty("c", JsonType.STRING)
      public child: string;
    }

    const deserialized = DeserializeObject({ c: "child", p: "parent", sameName: "mapped" }, Child);

    expect(deserialized).toEqual({ child: "child", parent: "parent", sameName: "mapped" });
  });

  it("should not require the class name of a mixin property", () => {
    class Walkable {
      @JsonProperty("l", JsonType.NUMBER)
      public legs: number;
    }

    interface Bird extends Walkable {}

    @JsonOptions({ mapClassProperties: true })
    @JsonMixin(Walkable)
    class Bird {
      public name: string = "default";
    }

    const deserialized = DeserializeObject({ l: 2, name: "Robin" }, Bird);

    expect(deserialized).toEqual({ legs: 2, name: "Robin" });
  });

  it("should still map a property that shares its name with another property's JSON name", () => {
    class TestClass {
      @JsonProperty("name", JsonType.STRING)
      public fullName: string;

      public name: string = "default";
    }

    const deserialized = DeserializeObject({ name: "Robin" }, TestClass, { mapClassProperties: true });

    expect(deserialized).toEqual({ fullName: "Robin", name: "Robin" });
  });

  it("should still throw when an unmapped class property is missing", () => {
    class TestClass {
      public sameName: string = "default";
    }

    expect(() => {
      DeserializeObject({}, TestClass, { mapClassProperties: true });
    }).toThrow("Property sameName is not defined in the JSON.");
  });
});

describe("Standard decorators: unsafe unknown keys", () => {
  class TestClass {
    @JsonProperty("t", JsonType.STRING)
    public test: string;
  }

  it("should not let the JSON replace the prototype", () => {
    const json = '{"t": "test", "__proto__": {"isAdmin": true}}';
    const deserialized = DeserializeObject(json, TestClass, { passUnknownProperties: true });

    expect(deserialized).toBeInstanceOf(TestClass);
    expect(Reflect.get(deserialized, "isAdmin")).toBeUndefined();
    expect(Object.hasOwn(deserialized, "__proto__")).toBe(false);
  });

  it("should not let an own __proto__ key replace the prototype of the output", () => {
    const instance = new TestClass();
    instance.test = "test";
    Object.defineProperty(instance, "__proto__", { enumerable: true, value: { isAdmin: true } });

    const json = SerializeObject(instance, { passUnknownProperties: true });

    expect(Object.getPrototypeOf(json)).toBe(Object.prototype);
    expect(Reflect.get(json, "isAdmin")).toBeUndefined();
  });

  it("should still map the instance when the JSON has a constructor key", () => {
    const json = { constructor: "kept", t: "test" };
    const deserialized = DeserializeObject(JSON.stringify(json), TestClass, { passUnknownProperties: true });

    expect(SerializeObject(deserialized, { passUnknownProperties: true })).toStrictEqual(json);
  });
});

describe("Standard decorators: missing property errors", () => {
  it("should not include the JSON", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    expect(() => {
      DeserializeObject({ password: "secret" }, TestClass);
    }).toThrow(/^Property t is not defined in the JSON\.$/);
  });
});

describe("Standard decorators: null handling", () => {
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

const loadCopy = async () => {
  vi.resetModules();
  return import("../../src");
};

describe("Standard decorators: multiple copies of the library", () => {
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

describe("Standard decorators: JsonProperty targets", () => {
  it("should support getters and setters, including on a mixin", () => {
    class Named {
      public stored: string = "";

      @JsonProperty("n", JsonType.STRING)
      public get name(): string {
        return this.stored;
      }

      public set name(value: string) {
        this.stored = value.trim();
      }
    }

    interface Host extends Named {}

    @JsonMixin(Named)
    class Host {
      public undecorated: string = "";
    }

    for (const target of [Named, Host]) {
      const deserialized = DeserializeObject({ n: " Robin " }, target);

      expect(deserialized.name).toBe("Robin");
      expect(SerializeObject(deserialized)).toStrictEqual({ n: "Robin" });
    }
  });

  it("should reject static members without touching built-ins", () => {
    expect(() => {
      class TestClass {
        @JsonProperty("t", JsonType.STRING)
        public static test: string;

        public undecorated: string = "";
      }

      return TestClass;
    }).toThrow('@JsonProperty("t") can only be used on public instance fields, accessors, getters and setters.');

    expect(Object.getOwnPropertySymbols(Function)).toEqual([]);
    expect(Object.getOwnPropertySymbols(Object)).toEqual([]);
  });

  it("should support accessors", () => {
    class Parent {
      @JsonProperty("p", JsonType.STRING)
      public accessor parent: string = "default";
    }

    class Child extends Parent {
      @JsonProperty("c", JsonType.NUMBER, PropertyNullability.IGNORE)
      public accessor child: number = 1;
    }

    const deserialized = DeserializeObject({ c: null, p: "parent" }, Child);

    expect(deserialized.parent).toBe("parent");
    expect(deserialized.child).toBe(1);
    expect(SerializeObject(deserialized)).toStrictEqual({ c: 1, p: "parent" });
    expect(Object.getOwnPropertySymbols(Object)).toEqual([]);
  });

  it("should support accessors on a mixin, including inherited ones", () => {
    class Animal {
      @JsonProperty("a", JsonType.NUMBER)
      public accessor age: number = 0;
    }

    class Walkable extends Animal {
      @JsonProperty("l", JsonType.NUMBER)
      public accessor legs: number = 0;
    }

    interface Bird extends Walkable {}

    @JsonMixin(Walkable)
    class Bird {
      @JsonProperty("n", JsonType.STRING)
      public name: string;
    }

    const bird = DeserializeObject({ a: 3, l: 2, n: "Robin" }, Bird);
    expect([bird.age, bird.legs, bird.name]).toEqual([3, 2, "Robin"]);

    bird.legs = 4;
    expect(SerializeObject(bird)).toStrictEqual({ a: 3, l: 4, n: "Robin" });
  });

  it("should reject methods and private members", () => {
    const decorate: any = JsonProperty("t", JsonType.STRING);
    const message = "can only be used on public instance fields, accessors, getters and setters.";

    expect(() => {
      class TestClass {
        @decorate
        public test(): void {}
      }

      return TestClass;
    }).toThrow(message);

    expect(() => {
      class TestClass {
        @decorate
        #test: string = "";

        public read(): string {
          return this.#test;
        }
      }

      return TestClass;
    }).toThrow(message);
  });
});

const missingReference: any = () => undefined;

describe("Standard decorators: type references", () => {
  it("should support a class that references itself", () => {
    class TreeNode {
      @JsonProperty("v", Number)
      public value: number;

      @JsonProperty("next", () => TreeNode, PropertyNullability.IGNORE)
      public next: TreeNode | null = null;

      @JsonProperty("children", [() => TreeNode], PropertyNullability.IGNORE)
      public children: TreeNode[] = [];
    }

    const deserialized = DeserializeObject({ children: [{ v: 2 }], next: { v: 3 }, v: 1 }, TreeNode);

    expect(deserialized.next).toBeInstanceOf(TreeNode);
    expect(deserialized.next?.value).toBe(3);
    expect(deserialized.children[0]).toBeInstanceOf(TreeNode);
    expect(SerializeObject(deserialized)).toStrictEqual({ children: [{ children: [], v: 2 }], next: { children: [], v: 3 }, v: 1 });
  });

  it("should support classes that reference each other", () => {
    class Author {
      @JsonProperty("books", [() => Book])
      public books: unknown[];
    }

    class Book {
      @JsonProperty("author", () => Author, PropertyNullability.IGNORE)
      public author: Author;
    }

    const deserialized = DeserializeObject({ books: [{ author: { books: [] } }] }, Author);

    expect(deserialized.books[0]).toBeInstanceOf(Book);
    expect(Reflect.get(Object(deserialized.books[0]), "author")).toBeInstanceOf(Author);
  });

  it("should name the referenced class in errors", () => {
    class TreeNode {
      @JsonProperty("next", () => TreeNode)
      public next: TreeNode;
    }

    expect(() => {
      DeserializeObject({ next: null }, TreeNode);
    }).toThrow("Property next is not a TreeNode. It is null.");
  });

  it("should throw when a reference does not resolve", () => {
    class TestClass {
      @JsonProperty("t", missingReference)
      public test: unknown;
    }

    expect(() => {
      DeserializeObject({ t: {} }, TestClass);
    }).toThrow("Property t has a type reference that does not return a class.");
  });

  it("should not share the resolved nullability between classes", () => {
    class Base {
      @JsonProperty("next", () => Base)
      public next: Base | null;
    }

    @JsonOptions({ defaultNullabilityMode: PropertyNullability.PASS })
    class Lenient {
      @JsonProperty("base", () => Base)
      public base: Base | null;
    }

    expect(DeserializeObject({ base: null }, Lenient).base).toBeNull();
    expect(() => {
      DeserializeObject({ next: null }, Base);
    }).toThrow("Property next is not a Base. It is null.");
  });
});

describe("Standard decorators: array type errors", () => {
  class Item {
    @JsonProperty("n", JsonType.NUMBER)
    public n: number;
  }

  it("should name the class when a null array is rejected", () => {
    class Holder {
      @JsonProperty("items", [Item])
      public items: Item[];
    }

    class LazyHolder {
      @JsonProperty("items", [() => Item])
      public items: Item[];
    }

    for (const holder of [Holder, LazyHolder]) {
      expect(() => {
        DeserializeObject({ items: null }, holder);
      }).toThrow(/^Property items is not a Item\[\]\. It is null\.$/);
    }
  });

  it("should reject type references to multiple types", () => {
    class Holder {
      @JsonProperty("items", [() => Item, () => Item])
      public items: Item[];
    }

    expect(() => {
      DeserializeObject({ items: [] }, Holder);
    }).toThrow("Property items is an array of multiple types. This is not supported.");
  });
});

describe("Standard decorators: inherited mixin members", () => {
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
