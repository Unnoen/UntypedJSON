import { type JsonConverter } from "./converters";
import { ConverterKey, GetOrCreateClassMetaData, type MetadataCarrier, MetadataKey } from "./metadata";
import { type PropertyDecorator, type PropertyValue } from "./property-types";
import {
  type BuiltInConstructorType,
  type Constructor,
  type ConverterConstructor,
  type DeserializeType,
  type IJsonClassMetadata,
  type IJsonClassOptions,
  type IJsonPropertyMetadata,
  JsonType,
  type PropertyNullability,
  type TypeReference,
} from "./types";

/**
 * Check if a given type is a built-in type (String, Number, Boolean).
 * @param {any} type - The type to check.
 * @returns {boolean} - True if the given type is a built-in type, false otherwise.
 */
const isBuiltInType = (type: any): type is BuiltInConstructorType => {
  return type === String || type === Number || type === Boolean;
};

const builtInToJsonType = (type: BuiltInConstructorType): JsonType => {
  switch (type) {
    case String: {
      return JsonType.STRING;
    }
    case Number: {
      return JsonType.NUMBER;
    }
    default: {
      return JsonType.BOOLEAN;
    }
  }
};

const isTypeReference = (value: unknown): value is TypeReference => {
  return typeof value === "function" && value.prototype === undefined;
};

const isConverterConstructor = (value: unknown): value is ConverterConstructor => {
  return typeof value === "function" && value.prototype?.[ConverterKey] === true;
};

type PropertyDecoratorContext =
  | ClassFieldDecoratorContext
  | ClassAccessorDecoratorContext
  | ClassGetterDecoratorContext
  | ClassSetterDecoratorContext;

const propertyKinds = new Set<unknown>(["field", "accessor", "getter", "setter"]);

const isPropertyContext = (value: any): value is PropertyDecoratorContext & { name: string } => {
  return (
    typeof value === "object" &&
    value !== null &&
    propertyKinds.has(value.kind) &&
    typeof value.name === "string" &&
    value.static === false &&
    value.private === false
  );
};

const metadataCarrierOf = (instance: unknown): (Function & MetadataCarrier) | undefined => {
  if (typeof instance !== "object" || instance === null) {
    return undefined;
  }

  return instance.constructor;
};

const createConverter = (converterClass: ConverterConstructor, jsonProperty: string): JsonConverter<any> => {
  const converter = new converterClass();

  if (typeof converter.Serialize !== "function" || typeof converter.Deserialize !== "function") {
    throw new TypeError(`Property ${jsonProperty} uses a JsonConverter without a Serialize and/or Deserialize method.`);
  }

  return converter;
};

const buildPropertyMetadata = (
  jsonProperty: string,
  type?: DeserializeType,
  nullabilityMode?: PropertyNullability,
): IJsonPropertyMetadata => {
  const array = Array.isArray(type);
  const candidate = array ? type[0] : type;

  if (isBuiltInType(candidate)) {
    const jsonType = builtInToJsonType(candidate);

    return {
      array,
      jsonProperty,
      nested: false,
      nullabilityMode,
      type: array ? [jsonType] : jsonType,
    };
  }

  if (isConverterConstructor(candidate)) {
    return {
      array,
      converter: createConverter(candidate, jsonProperty),
      jsonProperty,
      nested: false,
      nullabilityMode,
      type,
    };
  }

  if (isTypeReference(candidate)) {
    let resolved: IJsonPropertyMetadata | undefined;

    const resolve = (): IJsonPropertyMetadata => {
      if (resolved === undefined) {
        const target = candidate();

        if (typeof target !== "function" || isTypeReference(target)) {
          throw new TypeError(`Property ${jsonProperty} has a type reference that does not return a class.`);
        }

        if (array && type.length !== 1) {
          throw new TypeError(`Property ${jsonProperty} is an array of multiple types. This is not supported.`);
        }

        resolved = buildPropertyMetadata(jsonProperty, array ? [target] : target, nullabilityMode);
      }

      return resolved;
    };

    return { array, jsonProperty, nested: true, nullabilityMode, resolve, type };
  }

  const nested = typeof candidate === "function";

  return {
    array,
    classType: nested ? candidate : undefined,
    jsonProperty,
    nested,
    nullabilityMode,
    type,
  };
};

const registerProperty = (constructor: Function & MetadataCarrier, propertyKey: string, metadata: IJsonPropertyMetadata): void => {
  const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(constructor);

  if (classMetadata.properties[propertyKey] === metadata) {
    return;
  }

  classMetadata.properties[propertyKey] = metadata;
  constructor[MetadataKey] = classMetadata;
};

/**
 * Decorator for properties that should be serialized and deserialized.
 *
 * Works with both TC39 standard decorators and legacy `experimentalDecorators`.
 * @param {string} jsonProperty The name of the property in the JSON.
 * @param {DeserializeType} [type] The type of the property.
 * Can be a primitive type, a class, an array of either, or a JsonConverter.
 * Use an arrow function returning the class if it is not defined yet, such as when a class references itself.
 * Optional if a default value is provided, as it will infer the type from the default value.
 * @param {PropertyNullability} [nullabilityMode] The nullability mode of the property.
 * Defaults to PropertyNullability.MAP.
 * A different default can be set with the @JsonOptions decorator.
 * @example
 * class TestClass {
 *    \@JsonProperty('test', JsonType.STRING)
 *    public test: string;
 *
 *    \@JsonProperty('testArray', [JsonType.STRING])
 *    public testArray: string[] = [];
 * }
 */
export const JsonProperty = <Type extends DeserializeType | undefined = undefined>(
  jsonProperty: string,
  type?: Type,
  nullabilityMode?: PropertyNullability,
): PropertyDecorator<PropertyValue<Type>> => {
  const metadata = buildPropertyMetadata(jsonProperty, type, nullabilityMode);

  return (target: any, context: string | PropertyDecoratorContext): void => {
    if (isPropertyContext(context)) {
      const registered = context.kind === "accessor" ? { ...metadata, accessor: true } : metadata;

      context.addInitializer(function (this: unknown) {
        const constructor = metadataCarrierOf(this);

        if (constructor !== undefined) {
          registerProperty(constructor, context.name, registered);
        }
      });

      return;
    }

    if (typeof context !== "string" || typeof target === "function") {
      throw new TypeError(`@JsonProperty("${jsonProperty}") can only be used on public instance fields, accessors, getters and setters.`);
    }

    registerProperty(target.constructor, context, metadata);
  };
};

/**
 * Decorator for classes that should inherit (mix in) other classes.
 *
 * Works with both TC39 standard decorators and legacy `experimentalDecorators`,
 * as both pass the class itself as the first argument.
 * @param {Constructor[]} classes The classes to mix in.
 * @example
 * class Walkable {...}
 * class Flyable {...}
 *
 * \@JsonMixin(Walkable, Flyable)
 * class Bird {
 *    \@JsonProperty('name', JsonType.STRING)
 *    public name: string;
 * }
 */
export const JsonMixin = (...classes: Constructor[]) => {
  return function (target: Constructor & MetadataCarrier): void {
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(target);

    classMetadata.mixins = classes;

    target[MetadataKey] = classMetadata;
  };
};

/**
 * Decorator function that applies JSON options to a class.
 *
 * Works with both TC39 standard decorators and legacy `experimentalDecorators`.
 * @param {IJsonClassOptions} options - The JSON options to apply.
 */
export const JsonOptions = (options: IJsonClassOptions) => {
  return function (target: Constructor & MetadataCarrier): void {
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(target);

    classMetadata.options = options;

    target[MetadataKey] = classMetadata;
  };
};
