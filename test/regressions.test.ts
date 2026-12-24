import {
  DeserializeObject,
  JsonConverter,
  JsonMixin,
  JsonOptions,
  JsonProperty,
  JsonType,
  PropertyNullability,
  SerializeObject,
} from "../src";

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

describe("defaultNullabilityMode", () => {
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

    expect(attempt).toThrow("Property t is not a string. It is null.");
    DeserializeObject({ t: "test" }, Parent);
    expect(attempt).toThrow("Property t is not a string. It is null.");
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

describe("passUnknownProperties from JsonOptions", () => {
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

describe("passUnknownProperties when deserializing", () => {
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

describe("mapClassProperties with inheritance", () => {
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

describe("unsafe unknown keys", () => {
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

describe("missing property errors", () => {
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

describe("JsonProperty targets", () => {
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
});

const missingReference: any = () => undefined;

describe("type references", () => {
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

describe("array type errors", () => {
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
