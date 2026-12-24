import { DeserializeObject, JsonOptions, JsonProperty, JsonType, PropertyNullability } from "../../src";

describe("JsonOptions Tests", () => {
  it("should only apply the options to the class it is applied to", () => {
    @JsonOptions({
      defaultNullabilityMode: PropertyNullability.IGNORE,
    })
    class Parent {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    class Child extends Parent {
      @JsonProperty("t2", JsonType.STRING)
      public test2: string;
    }

    expect(() => {
      return DeserializeObject(
        {
          t: null,
          t2: null,
        },
        Child,
      );
    }).toThrow("Property t2 is not a string. It is null.");
  });
});

describe("defaultNullabilityMode", () => {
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
});
