import { DeserializeObject, JsonProperty, JsonType } from "../src";

/**
 * Deserialization tests.
 */
describe("DeserializeObject Tests", () => {
  it("should parse a JSON string", () => {
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const testJson = DeserializeObject('{"t": "test"}', TestClass);

    expect(testJson).toEqual({
      test: "test",
    });
  });

  it("should throw an error if the JSON string is invalid", () => {
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    expect(() => {
      DeserializeObject('{"test": "test"', TestClass);
    }).toThrow(SyntaxError);
  });

  it("should throw an error if the JSON is not an object", () => {
    class TestClass {
      @JsonProperty("test", JsonType.STRING)
      public test: string;
    }

    expect(() => {
      // @ts-expect-error(2345) - This is intentional.
      DeserializeObject(1, TestClass);
    }).toThrow("json is not an object or string.");
  });

  it("should throw an error if an array with more than one type is passed", () => {
    class TestClass {
      @JsonProperty("test", [JsonType.STRING, JsonType.NUMBER])
      public test: string[];
    }

    expect(() => {
      DeserializeObject(
        {
          test: ["test", 1],
        },
        TestClass,
      );
    }).toThrow("Property test is an array of multiple types. This is not supported.");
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
