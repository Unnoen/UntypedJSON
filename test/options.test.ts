import { DeserializeObject, JsonMixin, JsonOptions, JsonProperty, JsonType, PropertyNullability, SerializeObject } from "../src";

describe("JsonOptions Tests", () => {
  it("should use the default nullability mode if not passed", () => {
    @JsonOptions({
      defaultNullabilityMode: PropertyNullability.IGNORE,
    })
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;
    }

    const testJson = DeserializeObject(
      {
        t: null,
      },
      TestClass,
    );

    expect(testJson.test).toBeUndefined();
  });

  it("should map JSON properties to class properties of the same name if mapClassNames is true", () => {
    @JsonOptions({
      mapClassProperties: true,
    })
    class TestClass {
      @JsonProperty("t", JsonType.STRING)
      public test: string;

      public test2?: string = undefined;

      public test3?: string[] = undefined;

      public test4: number = 1;
    }

    const testJson = DeserializeObject(
      {
        t: "test",
        test2: "test2",
        test3: ["test3"],
        test4: 2,
      },
      TestClass,
    );

    expect(testJson).toEqual({
      test: "test",
      test2: "test2",
      test3: ["test3"],
      test4: 2,
    });
  });
});

describe("DeserializeOptions Tests", () => {
  describe("passUnknownProperties Tests", () => {
    it("should pass unknown properties if passUnknownProperties is true", () => {
      class TestClass {
        @JsonProperty("t", JsonType.STRING)
        public test: string;
      }

      const testJson = DeserializeObject(
        {
          t: "test",
          test2: "test2",
        },
        TestClass,
        {
          passUnknownProperties: true,
        },
      );

      expect(testJson).toEqual({
        test: "test",
        test2: "test2",
      });
    });

    it("should pass unknown properties of all child classes if passUnknownProperties is true", () => {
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
            t: "test",
            test2: "test2",
          },
        },
        Parent,
        {
          passUnknownProperties: true,
        },
      );

      expect(testJson).toEqual({
        child: {
          test: "test",
          test2: "test2",
        },
      });
    });

    it("should not pass unknown properties if passUnknownProperties is false or not passed", () => {
      class TestClass {
        @JsonProperty("t", JsonType.STRING)
        public test: string;
      }

      const testJson = DeserializeObject(
        {
          t: "test",
          test2: "test2",
        },
        TestClass,
        {
          passUnknownProperties: false,
        },
      );

      expect(testJson.test).toBe("test");
      expect(Reflect.get(testJson, "test2")).toBeUndefined();

      class TestClass2 {
        @JsonProperty("test", JsonType.STRING)
        public test: string;
      }

      const testJson2 = DeserializeObject(
        {
          test: "test",
          test2: "test2",
        },
        TestClass2,
      );

      expect(testJson2).toEqual({
        test: "test",
      });
    });
  });

  describe("mapClassProperties Tests", () => {
    it("should map JSON properties to class properties of the same name if mapClassNames is true", () => {
      class TestClass {
        @JsonProperty("t", JsonType.STRING)
        public test: string;

        public test2?: string = undefined;

        public test3?: string[] = undefined;

        public test4: number = 1;
      }

      const testJson = DeserializeObject(
        {
          t: "test",
          test2: "test2",
          test3: ["test3"],
          test4: 2,
        },
        TestClass,
        {
          mapClassProperties: true,
        },
      );

      expect(testJson).toEqual({
        test: "test",
        test2: "test2",
        test3: ["test3"],
        test4: 2,
      });
    });
  });
});

describe("SerializeOptions Tests", () => {
  describe("passUnknownProperties Tests", () => {
    it("should pass unknown properties if passUnknownProperties is true", () => {
      class TestClass {
        @JsonProperty("t", JsonType.STRING)
        public test: string;
      }

      const testJson = new TestClass();
      testJson.test = "test";
      Object.assign(testJson, { test2: "test2" });

      expect(
        JSON.stringify(
          SerializeObject(testJson, {
            passUnknownProperties: true,
          }),
        ),
      ).toBe('{"t":"test","test2":"test2"}');
    });

    it("should pass unknown properties of all child classes if passUnknownProperties is true", () => {
      class Child {
        @JsonProperty("t", JsonType.STRING)
        public test: string;
      }

      class Parent {
        @JsonProperty("c", Child)
        public child: Child;
      }

      const testJson = new Parent();
      testJson.child = new Child();
      testJson.child.test = "test";
      Object.assign(testJson.child, { test2: "test2" });

      expect(
        JSON.stringify(
          SerializeObject(testJson, {
            passUnknownProperties: true,
          }),
        ),
      ).toBe('{"c":{"t":"test","test2":"test2"}}');
    });

    it("should not pass unknown properties if passUnknownProperties is false or not passed", () => {
      class TestClass {
        @JsonProperty("t", JsonType.STRING)
        public test: string;
      }

      const testJson = new TestClass();
      testJson.test = "test";
      Object.assign(testJson, { test2: "test2" });

      expect(
        JSON.stringify(
          SerializeObject(testJson, {
            passUnknownProperties: false,
          }),
        ),
      ).toBe('{"t":"test"}');

      const testJson2 = new TestClass();
      testJson2.test = "test";
      Object.assign(testJson2, { test2: "test2" });

      expect(JSON.stringify(SerializeObject(testJson2))).toBe('{"t":"test"}');
    });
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
