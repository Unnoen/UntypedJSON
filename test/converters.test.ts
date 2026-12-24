import { DeserializeObject, JsonConverter, JsonProperty, JsonType, SerializeObject } from "../src";
import { PrefixConverter, ShoutingPrefixConverter } from "./fixtures";

/**
 * Tests for JsonConverter.
 */
describe("JsonConverter Tests", () => {
  it("should deserialize from string to date", () => {
    class DateConverter extends JsonConverter<Date> {
      public Serialize(value: Date): string {
        return value.toISOString();
      }

      public Deserialize(value: JsonType.STRING): Date {
        return new Date(value);
      }
    }

    class TestClass {
      @JsonProperty("date", DateConverter)
      public date: Date;
    }

    const jsonString = '{"date": "2019-01-01T00:00:00.000Z"}';

    const testClass = DeserializeObject(jsonString, TestClass);

    expect(testClass.date).toBeInstanceOf(Date);
    expect(testClass.date.getFullYear()).toBe(2_019);
  });

  it("should deserialize from date to string", () => {
    class DateConverter extends JsonConverter<Date> {
      public Serialize(value: Date): string {
        return value.toISOString();
      }

      public Deserialize(value: JsonType.STRING): Date {
        return new Date(value);
      }
    }

    class TestClass {
      @JsonProperty("date", DateConverter)
      public date: Date;
    }

    const testClass = new TestClass();
    testClass.date = new Date("2019-01-01");

    const json = SerializeObject(testClass);

    expect(JSON.stringify(json)).toBe('{"date":"2019-01-01T00:00:00.000Z"}');
  });

  it("should deserialize and prefix a string", () => {
    class StringConverter extends JsonConverter<string> {
      public Serialize(value: string): string {
        return `prefix-${value}`;
      }

      public Deserialize(value: JsonType.STRING): string {
        return value.replace("prefix-", "");
      }
    }

    class TestClass {
      @JsonProperty("prefix", StringConverter)
      public prefix: string;
    }

    const jsonString = '{"prefix": "prefix-value"}';

    const testClass = DeserializeObject(jsonString, TestClass);

    expect(testClass.prefix).toBe("value");
  });
});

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
