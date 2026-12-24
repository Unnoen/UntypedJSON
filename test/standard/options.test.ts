import { DeserializeObject, JsonOptions, JsonProperty, JsonType, PropertyNullability } from "../../src";

describe("JsonOptions", () => {
  // Documented mode difference.
  // Standard field decorators cannot see their declaring class, and register on the class being constructed instead.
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

    DeserializeObject({ t: "test" }, Parent);
    expect(attempt().test).toBeUndefined();
  });
});
