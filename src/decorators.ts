import { GetOrCreateClassMetaData, isBuiltInType, type MetadataCarrier, MetadataKey } from "./helpers";
import {
  type BuiltInConstructorType,
  type Constructor,
  type DeserializeType,
  type IJsonClassMetadata,
  type IJsonClassOptions,
  type IJsonPropertyMetadata,
  JsonType,
  type PropertyNullability,
} from "./types";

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

/**
 * Decorator for properties that should be serialized and deserialized.
 * @param {string} jsonProperty The name of the property in the JSON.
 * @param {DeserializeType} [type] The type of the property.
 * Can be a primitive type, a class, an array of either, or a JsonConverter.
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
export const JsonProperty = (jsonProperty: string, type?: DeserializeType, nullabilityMode?: PropertyNullability) => {
  return function (target: any, propertyKey: string) {
    const isArray = Array.isArray(type);
    let isClass = false;
    let classType: (new () => any) | undefined;
    let processedType = type;

    if (isBuiltInType(type)) {
      processedType = builtInToJsonType(type);
    } else if (isArray && isBuiltInType(type[0])) {
      processedType = [builtInToJsonType(type[0])];
    } else {
      const candidate = isArray ? type[0] : type;

      isClass = typeof candidate === "function";
      classType = typeof candidate === "function" ? candidate : undefined;
    }

    const metadata: IJsonPropertyMetadata = {
      array: isArray,
      classType,
      jsonProperty,
      nested: isClass,
      nullabilityMode,
      type: processedType,
    };

    const targetConstructor: Function & MetadataCarrier = target.constructor;
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(targetConstructor);
    classMetadata.properties[propertyKey] = metadata;
    targetConstructor[MetadataKey] = classMetadata;
  };
};

/**
 * Decorator for classes that should inherit (mix in) other classes.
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
 * @param {IJsonClassOptions} options - The JSON options to apply.
 */
export const JsonOptions = (options: IJsonClassOptions) => {
  return function (target: Constructor & MetadataCarrier): void {
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(target);

    classMetadata.options = options;

    target[MetadataKey] = classMetadata;
  };
};
