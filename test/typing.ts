import { DeserializeObject, JsonConverter, JsonProperty, JsonType, PropertyNullability, SerializeObject, STRING } from "../src";

/**
 * Compile-time tests, checked by `yarn typecheck` in both decorator modes.
 * Each property in Mismatched differs from the one in Matching only by its type.
 */
class DateConverter extends JsonConverter<Date, string> {
  public Serialize(value: Date): string {
    return value.toISOString();
  }

  public Deserialize(value: string): Date {
    return new Date(value);
  }
}

class Item {
  public id: number;
}

class SpecialItem extends Item {
  public extra: number;
}

enum Kind {
  First = "first",
  Second = "second",
}

declare const anyType: any;

const itemType: any = [Item];

export class Matching {
  @JsonProperty("number", JsonType.NUMBER)
  public number: number;

  @JsonProperty("array", [String])
  public array: string[];

  @JsonProperty("builtIn", String)
  public builtIn: string;

  @JsonProperty("converter", DateConverter)
  public converter: Date;

  @JsonProperty("converters", [DateConverter])
  public converters: Date[];

  @JsonProperty("nested", Item)
  public nested: Item;

  @JsonProperty("nestedArray", [Item])
  public nestedArray: Item[];

  @JsonProperty("reference", () => Item)
  public reference: Item;

  @JsonProperty("references", [() => Item])
  public references: Item[];

  @JsonProperty("object", JsonType.OBJECT)
  public object: Record<string, number>;

  @JsonProperty("constant", STRING)
  public constant: string;

  @JsonProperty("nullable", Number)
  public nullable: number | null;

  @JsonProperty("getter", Boolean)
  public get getter(): boolean {
    return true;
  }
}

export class Mismatched {
  // @ts-expect-error The property has the wrong type.
  @JsonProperty("number", JsonType.NUMBER)
  public number: string;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("array", [String])
  public array: string;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("builtIn", String)
  public builtIn: string[];

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("converter", DateConverter)
  public converter: string;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("converters", [DateConverter])
  public converters: string[];

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("nested", Item)
  public nested: Date;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("nestedArray", [Item])
  public nestedArray: Item;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("reference", () => Item)
  public reference: number;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("references", [() => Item])
  public references: number[];

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("object", JsonType.OBJECT)
  public object: string;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("constant", STRING)
  public constant: number;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("nullable", Number)
  public nullable: string | null;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("getter", Boolean)
  public get getter(): string {
    return "";
  }
}

export class Flexible<Value> {
  @JsonProperty("enum", JsonType.STRING)
  public enum: Kind;

  @JsonProperty("enums", [JsonType.STRING])
  public enums?: Kind[];

  @JsonProperty("literal", String, PropertyNullability.PASS)
  public literal: "a" | "b" | null;

  @JsonProperty("wider", String)
  public wider: string | number;

  @JsonProperty("unknown", String)
  public unknown: unknown;

  @JsonProperty("any", String)
  public any: any;

  @JsonProperty("subclass", Item)
  public subclass: SpecialItem;

  @JsonProperty("readonly", [Item])
  public readonly readonly: readonly Item[];

  @JsonProperty("inferred")
  public inferred = 5;

  @JsonProperty("generic", JsonType.ANY)
  public generic: Value;

  // Generic types cannot be compared, and need a type of any to compile.
  @JsonProperty("genericItems", itemType)
  public genericItems: Value[];

  @JsonProperty("untyped", anyType)
  public untyped: Date;

  @JsonProperty("self", () => Flexible, PropertyNullability.IGNORE)
  public self: Flexible<Value> | null;

  @JsonProperty("children", [() => Flexible])
  public children: Array<Flexible<Value>>;

  @JsonProperty("protected", Number)
  protected protected: number;

  @JsonProperty("private", String)
  private private: string;

  @JsonProperty("setter", String)
  public set setter(value: string) {
    this.private = value;
  }
}

export const one: Item = DeserializeObject({}, Item);
export const many: Item[] = DeserializeObject([], [Item]);
export const serialized: object[] = SerializeObject(many);
// @ts-expect-error One class gives one instance.
export const notMany: Item[] = DeserializeObject([], Item);
