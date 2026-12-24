import { DeserializeObject, JsonMixin, JsonProperty, JsonType, PropertyNullability, SerializeObject } from "../../src";

describe("JsonProperty targets", () => {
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
