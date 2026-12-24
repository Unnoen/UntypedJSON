import { DeserializeObject, JsonConverter, JsonMappingError, JsonMixin, JsonProperty, JsonType } from "../src";

class Item {
  @JsonProperty("n", JsonType.NUMBER)
  public number: number;
}

class Order {
  @JsonProperty("items", [Item])
  public items: Item[];
}

class DateConverter extends JsonConverter<Date, string> {
  public Serialize(value: Date): string {
    return value.toISOString();
  }

  public Deserialize(value: string): Date {
    const date = new Date(value);
    date.toISOString();
    return date;
  }
}

const catchError = (action: () => unknown): unknown => {
  try {
    action();
  } catch (error) {
    return error;
  }

  throw new Error("Expected an error.");
};

const expectMappingError = (action: () => unknown, path: string, message: string): JsonMappingError => {
  const error = catchError(action);

  if (!(error instanceof JsonMappingError)) {
    throw new TypeError("Expected a JsonMappingError.", { cause: error });
  }

  expect(error).toBeInstanceOf(TypeError);
  expect(error.name).toBe("JsonMappingError");
  expect(error.path).toBe(path);
  expect(error.message).toBe(message);

  return error;
};

describe("JsonMappingError paths", () => {
  it("should name a property at the root", () => {
    expectMappingError(() => DeserializeObject({ n: "1" }, Item), "n", "Property n is not a number. It is a string.");
    expectMappingError(() => DeserializeObject({ n: null }, Item), "n", "Property n is not a number. It is null.");
    expectMappingError(() => DeserializeObject({}, Item), "n", "Property n is not defined in the JSON.");
  });

  it("should describe arrays as arrays", () => {
    class TestClass {
      @JsonProperty("t", String)
      public test: string;
    }

    expectMappingError(() => DeserializeObject({ t: [] }, TestClass), "t", "Property t is not a string. It is an array.");
  });

  it("should show its name in the stack trace", () => {
    const error = expectMappingError(() => DeserializeObject({}, Item), "n", "Property n is not defined in the JSON.");

    expect(error.stack).toMatch(/^JsonMappingError: Property n is not defined in the JSON\.\n/);
  });

  it("should have an empty path when the JSON itself is invalid", () => {
    expectMappingError(() => DeserializeObject("null", Item), "", "json is not an object or string. It is null.");
    expectMappingError(() => DeserializeObject([], Item), "", "json is an array. Use [Item] to deserialize an array.");
    expectMappingError(() => DeserializeObject({}, [Item]), "", "json is not an array of Item. It is an object.");
  });

  it("should include nested classes and array indexes", () => {
    class Customer {
      @JsonProperty("order", Order)
      public order: Order;
    }

    const missing = () => DeserializeObject({ order: { items: [{ n: 1 }, {}] } }, Customer);
    const wrong = () => DeserializeObject({ order: { items: [{ n: "1" }] } }, Customer);
    const notArray = () => DeserializeObject({ order: { items: {} } }, Customer);

    expectMappingError(missing, "order.items[1].n", "Property order.items[1].n is not defined in the JSON.");
    expectMappingError(wrong, "order.items[0].n", "Property order.items[0].n is not a number. It is a string.");
    expectMappingError(notArray, "order.items", "Property order.items is not an array. It is an object.");
  });

  it("should point at the invalid item of an array", () => {
    class Tagged {
      @JsonProperty("tags", [String])
      public tags: string[];
    }

    expectMappingError(
      () => DeserializeObject({ items: [{ n: 1 }, null] }, Order),
      "items[1]",
      "Property items is not an array of Item. Item 1 is null.",
    );
    expectMappingError(
      () => DeserializeObject({ tags: ["a", "b", 3] }, Tagged),
      "tags[2]",
      "Property tags is not an array of string. Item 2 is a number.",
    );
  });

  it("should start with the index for top-level arrays", () => {
    expectMappingError(() => DeserializeObject([{ n: 1 }, {}], [Item]), "[1].n", "Property [1].n is not defined in the JSON.");
    expectMappingError(() => DeserializeObject([null], [Item]), "[0]", "json is not an array of Item. Item 0 is null.");
  });

  it("should quote names that are not identifiers", () => {
    class Quoted {
      @JsonProperty("first name", String)
      public name: string;

      @JsonProperty('a"b', [Item])
      public items: Item[];
    }

    expectMappingError(() => DeserializeObject({}, Quoted), '["first name"]', 'Property ["first name"] is not defined in the JSON.');
    expectMappingError(
      () => DeserializeObject([{ 'a"b': [{}], "first name": "a" }], [Quoted]),
      String.raw`[0]["a\"b"][0].n`,
      String.raw`Property [0]["a\"b"][0].n is not defined in the JSON.`,
    );
  });

  it("should follow type references", () => {
    class TreeNode {
      @JsonProperty("children", [() => TreeNode])
      public children: TreeNode[];
    }

    expectMappingError(
      () => DeserializeObject({ children: [{ children: [{}] }] }, TreeNode),
      "children[0].children[0].children",
      "Property children[0].children[0].children is not defined in the JSON.",
    );
  });

  it("should give mixin properties the path of the host", () => {
    @JsonMixin(Order)
    class Host {
      public undecorated: string = "";
    }

    class Wrapper {
      @JsonProperty("host", Host)
      public host: Host;
    }

    expectMappingError(
      () => DeserializeObject({ host: { items: [{}] } }, Wrapper),
      "host.items[0].n",
      "Property host.items[0].n is not defined in the JSON.",
    );
  });

  it("should include class properties mapped by name", () => {
    class Named {
      public sameName: string = "";
    }

    class Wrapper {
      @JsonProperty("named", Named)
      public named: Named;
    }

    expectMappingError(
      () => DeserializeObject({ named: {} }, Wrapper, { mapClassProperties: true }),
      "named.sameName",
      "Property named.sameName is not defined in the JSON.",
    );
  });
});

describe("JsonMappingError from converters", () => {
  it("should wrap the original error", () => {
    class Event {
      @JsonProperty("date", DateConverter)
      public date: Date;

      @JsonProperty("dates", [DateConverter])
      public dates: Date[];
    }

    const valid = "2020-01-01";
    const single = expectMappingError(
      () => DeserializeObject([{ date: "x", dates: [] }], [Event]),
      "[0].date",
      "Property [0].date could not be converted. Invalid time value",
    );
    const inArray = expectMappingError(
      () => DeserializeObject({ date: valid, dates: [valid, "x"] }, Event),
      "dates[1]",
      "Property dates[1] could not be converted. Invalid time value",
    );

    expect(single.cause).toBeInstanceOf(RangeError);
    expect(inArray.cause).toBeInstanceOf(RangeError);
  });

  it("should support thrown values that are not errors", () => {
    const reason: unknown = { code: 1 };

    class Throwing extends JsonConverter<string, string> {
      public Serialize(value: string): string {
        return value;
      }

      public Deserialize(): string {
        throw reason;
      }
    }

    class TestClass {
      @JsonProperty("t", Throwing)
      public test: string;
    }

    const error = expectMappingError(() => DeserializeObject({ t: "a" }, TestClass), "t", "Property t could not be converted.");

    expect(error.cause).toBe(reason);
  });

  it("should not join the path of a converter that deserializes on its own", () => {
    class Unwrapping extends JsonConverter<Item, { inner: object }> {
      public Serialize(value: Item): { inner: object } {
        return { inner: value };
      }

      public Deserialize(value: { inner: object }): Item {
        return DeserializeObject(value.inner, Item);
      }
    }

    class TestClass {
      @JsonProperty("t", Unwrapping)
      public test: Item;
    }

    const error = expectMappingError(
      () => DeserializeObject({ t: { inner: {} } }, TestClass),
      "t",
      "Property t could not be converted. Property n is not defined in the JSON.",
    );

    expect(error.cause).toHaveProperty("path", "n");
  });

  it("should not wrap errors from setters or constructors", () => {
    class Strict {
      @JsonProperty("d", DateConverter)
      public get date(): Date {
        return new Date(0);
      }

      public set date(_value: Date) {
        throw new RangeError("setter");
      }
    }

    class Broken {
      public undecorated: string = "";

      public constructor() {
        throw new RangeError("constructor");
      }
    }

    class Wrapper {
      @JsonProperty("broken", Broken)
      public broken: Broken;
    }

    expect(catchError(() => DeserializeObject({ d: "2020-01-01" }, Strict))).toEqual(new RangeError("setter"));
    expect(catchError(() => DeserializeObject({ broken: {} }, Wrapper))).toEqual(new RangeError("constructor"));
  });
});

describe("errors that are not JsonMappingError", () => {
  it("should keep mistakes in the code as a TypeError", () => {
    class Untyped {
      @JsonProperty("t")
      public test: string;
    }

    const error = catchError(() => DeserializeObject({ t: "a" }, Untyped));

    expect(error).toBeInstanceOf(TypeError);
    expect(error).not.toBeInstanceOf(JsonMappingError);
  });
});
