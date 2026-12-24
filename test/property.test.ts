import { DeserializeObject, JsonMixin, JsonOptions, JsonProperty, JsonType, PropertyNullability, SerializeObject } from "../src";

const missingReference: any = () => undefined;

/**
 * Tests for deserializing JSON into a class instance with the JsonProperty decorator.
 */
describe("JsonProperty Deserialize Tests", () => {
  it("should deserialize correctly", () => {
    class TestClass {
      @JsonProperty("i", JsonType.NUMBER)
      public int: number;

      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const testJson = DeserializeObject(
      {
        i: 1,
        t: "test",
      },
      TestClass,
    );

    expect(testJson).toEqual({
      int: 1,
      test: "test",
    });
  });

  it("should deserialize array properties correctly", () => {
    class TestClass {
      @JsonProperty("t", [JsonType.STRING])
      public test: string[];
    }

    const testJson = DeserializeObject(
      {
        t: ["content"],
      },
      TestClass,
    );

    expect(testJson).toEqual({
      test: ["content"],
    });
  });

  it("should deserialize class properties correctly", () => {
    class Child {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    class Parent {
      @JsonProperty("c", Child)
      public child: Child;
    }

    const testJson = DeserializeObject(
      {
        c: {
          t: "content",
        },
      },
      Parent,
    );

    expect(testJson).toEqual({
      child: {
        test: "content",
      },
    });
  });

  it("should deserialize array of class properties correctly", () => {
    class Child {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    class Parent {
      @JsonProperty("c", [Child])
      public child: Child[];
    }

    const testJson = DeserializeObject(
      {
        c: [
          {
            t: "content",
          },
        ],
      },
      Parent,
    );

    expect(testJson).toEqual({
      child: [
        {
          test: "content",
        },
      ],
    });
  });

  it("should deserialize multi-nested class properties correctly", () => {
    class Child {
      @JsonProperty("t", [JsonType.STRING])
      public test: string[];
    }

    class Parent {
      @JsonProperty("c", Child)
      public child: Child;
    }

    class GrandParent {
      @JsonProperty("p", Parent)
      public parent: Parent;
    }

    const testJson = DeserializeObject(
      {
        p: {
          c: {
            t: ["content"],
          },
        },
      },
      GrandParent,
    );

    expect(testJson).toEqual({
      parent: {
        child: {
          test: ["content"],
        },
      },
    });
  });

  it("should deserialize extended class properties correctly", () => {
    class Child {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    class Parent extends Child {
      @JsonProperty("t2", JsonType.STRING)
      public test2: string;
    }

    const testJson = DeserializeObject(
      {
        t: "content",
        t2: "content2",
      },
      Parent,
    );

    expect(testJson).toEqual({
      test: "content",
      test2: "content2",
    });
  });

  it("should deserialize with built in constructors correctly", () => {
    class TestClass {
      @JsonProperty("i", Number)
      public int: number;

      @JsonProperty("t", String)
      public test: string;

      @JsonProperty("b", Boolean)
      public bool: boolean;

      @JsonProperty("a", [String])
      public array: string[];
    }

    const testJson = DeserializeObject(
      {
        a: ["test"],
        b: true,
        i: 1,
        t: "test",
      },
      TestClass,
    );

    expect(testJson).toEqual({
      array: ["test"],
      bool: true,
      int: 1,
      test: "test",
    });
  });
});

/**
 * Tests for serializing a class into JSON with the JsonProperty decorator.
 */
describe("JsonProperty Serialize Tests", () => {
  it("should serialize a class correctly", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const testJson = new TestClass();
    testJson.test = "test";

    expect(JSON.stringify(SerializeObject(testJson))).toBe('{"t":"test"}');
  });

  it("should serialize a class with an array correctly", () => {
    // noinspection JSMismatchedCollectionQueryUpdate - This is intentional.
    class TestClass {
      @JsonProperty("t", [JsonType.STRING])
      public test: string[];
    }

    const testJson = new TestClass();
    testJson.test = ["test"];

    expect(JSON.stringify(SerializeObject(testJson))).toBe('{"t":["test"]}');
  });

  it("should serialize a class with a nested class correctly", () => {
    class Child {
      @JsonProperty("c", JsonType.STRING)
      public child: string;
    }

    class TestClass {
      @JsonProperty("t", Child)
      public test: Child;
    }

    const testJson = new TestClass();
    testJson.test = new Child();
    testJson.test.child = "test";

    expect(JSON.stringify(SerializeObject(testJson))).toBe('{"t":{"c":"test"}}');
  });

  it("should serialize a class with an array of nested classes correctly", () => {
    class Child {
      @JsonProperty("c", JsonType.STRING)
      public child: string;
    }

    class TestClass {
      @JsonProperty("t", [Child])
      public test: Child[];
    }

    const testJson = new TestClass();
    testJson.test = [new Child()];
    testJson.test[0].child = "test";

    expect(JSON.stringify(SerializeObject(testJson))).toBe('{"t":[{"c":"test"}]}');
  });

  it("should serialize with built in constructors correctly", () => {
    class TestClass {
      @JsonProperty("i", Number)
      public int: number;

      @JsonProperty("t", String)
      public test: string;

      @JsonProperty("b", Boolean)
      public bool: boolean;

      @JsonProperty("a", [String])
      public array: string[];
    }

    const testJson = new TestClass();
    testJson.array = ["test"];
    testJson.bool = true;
    testJson.int = 1;
    testJson.test = "test";

    expect(JSON.stringify(SerializeObject(testJson))).toBe('{"i":1,"t":"test","b":true,"a":["test"]}');
  });
});

/**
 * Tests for the JsonProperty type checking.
 */
describe("JsonProperty Type Tests", () => {
  it("should throw an error when deserializing a property with the wrong type", () => {
    class TestClass {
      @JsonProperty("i", JsonType.NUMBER)
      public int: number;

      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    expect(() => {
      return DeserializeObject(
        {
          i: "1",
          t: "test",
        },
        TestClass,
      );
    }).toThrow("Property i is not a number. It is a string.");
  });

  it("should throw an error when deserializing a property with the wrong type in an array", () => {
    class TestClass {
      @JsonProperty("t", [JsonType.STRING])
      public test: string[];
    }

    expect(() => {
      return DeserializeObject(
        {
          t: [1],
        },
        TestClass,
      );
    }).toThrow("Property t is not an array of string. It is an array of number.");
  });

  it("should throw an error when deserializing a property with the wrong type in a class", () => {
    class Child {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    class Parent {
      @JsonProperty("c", Child)
      public child: Child;
    }

    expect(() => {
      return DeserializeObject(
        {
          c: {
            t: 1,
          },
        },
        Parent,
      );
    }).toThrow("Property t is not a string. It is a number.");
  });

  it("should infer the type from the default value if type not passed", () => {
    class TestClass {
      @JsonProperty("t")
      public test = "default";
    }

    class TestClass2 {
      @JsonProperty("t")
      public test = 1;
    }

    const testJson = DeserializeObject(
      {
        t: "test",
      },
      TestClass,
    );

    const testJson2 = DeserializeObject(
      {
        t: 1,
      },
      TestClass2,
    );

    expect(testJson).toEqual({
      test: "test",
    });

    expect(testJson2).toEqual({
      test: 1,
    });
  });

  it("should use the passed in type even if a default value is passed", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string | number = 1;
    }

    const testJson = DeserializeObject(
      {
        t: "text",
      },
      TestClass,
    );

    expect(testJson).toEqual({
      test: "text",
    });
  });

  it("should throw an error if type is not passed and a default value is not provided", () => {
    class TestClass {
      @JsonProperty("t")
      public test: number;
    }

    expect(() => {
      DeserializeObject(
        {
          t: "text",
        },
        TestClass,
      );
    }).toThrow("Property test does not have a type and cannot be inferred from the default value.");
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
    const decorate: any = JsonProperty("t", JsonType.STRING);

    expect(() => {
      class TestClass {
        @decorate
        public static test: string;

        public undecorated: string = "";
      }

      return TestClass;
    }).toThrow('@JsonProperty("t") can only be used on public instance fields, accessors, getters and setters.');

    expect(Object.getOwnPropertySymbols(Function)).toEqual([]);
    expect(Object.getOwnPropertySymbols(Object)).toEqual([]);
  });
});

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

describe("repeated construction", () => {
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
