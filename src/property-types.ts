import { type JsonConverter } from "./converters";
import { type JsonType } from "./types";

type IsAny<T> = 0 extends 1 & T ? true : false;

/**
 * The type a property holds, based on the type passed to @JsonProperty.
 * Resolves to any when the type is inferred at runtime, or is not specific enough to check.
 */
export type PropertyValue<Type> =
  IsAny<Type> extends true
    ? any
    : [Type] extends [undefined]
      ? any
      : Type extends ReadonlyArray<infer Item>
        ? Array<PropertyValue<Item>>
        : Type extends StringConstructor | JsonType.STRING
          ? string
          : Type extends NumberConstructor | JsonType.NUMBER
            ? number
            : Type extends BooleanConstructor | JsonType.BOOLEAN
              ? boolean
              : Type extends JsonType.OBJECT
                ? object
                : Type extends JsonType
                  ? any
                  : Type extends new () => infer Instance
                    ? Instance extends JsonConverter<infer Value>
                      ? Value
                      : Instance
                    : Type extends () => infer Reference
                      ? PropertyValue<Reference>
                      : any;

type TypeMismatch<Value, Property> = {
  "The type passed to @JsonProperty does not match the property": { passed: Value; property: Property };
};

/**
 * Accepts types that are assignable in either direction, ignoring null and undefined.
 * This allows properties to be wider or narrower than the JSON, such as string enums.
 */
type CheckValue<Value, Property> =
  IsAny<Value> extends true
    ? unknown
    : IsAny<Property> extends true
      ? unknown
      : [Value] extends [Property]
        ? unknown
        : [NonNullable<Property>] extends [Value]
          ? unknown
          : TypeMismatch<Value, Property>;

type PropertyContext =
  | ClassFieldDecoratorContext
  | ClassAccessorDecoratorContext
  | ClassGetterDecoratorContext
  | ClassSetterDecoratorContext;

type UnsupportedMember = {
  "@JsonProperty can only be used on public instance members": never;
};

type CheckContext<Value, Target, Context> = Context extends string
  ? Context extends keyof Target
    ? CheckValue<Value, Target[Context]>
    : unknown
  : Context extends { private: false; static: false }
    ? Context extends { access: { get: (object: any) => infer Property } }
      ? CheckValue<Value, Property>
      : Context extends { access: { set: (object: any, value: infer Property) => void } }
        ? CheckValue<Value, Property>
        : unknown
    : UnsupportedMember;

/**
 * The decorator returned by @JsonProperty, which checks the property it is applied to.
 * The context is the name of the property with legacy decorators, and a context object with standard decorators.
 */
export type PropertyDecorator<Value> = <Target, Context extends string | PropertyContext>(
  target: Target,
  context: Context & CheckContext<Value, Target, Context>,
) => void;
