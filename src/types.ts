import { type JsonConverter } from "./converters";

/**
 * Represents the options for deserializing an object.
 * @property {boolean} [mapClassProperties=false] - Whether to try and map JSON properties to class names by default.
 * This means you don't need to use @JsonProperty if the property name is the same as the class name.
 * @property {boolean} [passUnknownProperties=false] - Determines whether unknown properties should be passed or ignored during deserialization from JSON.
 */
export type DeserializeOptions = {
  mapClassProperties?: boolean;
  passUnknownProperties?: boolean;
};

/**
 * Options for serializing objects.
 * @property {boolean} [passUnknownProperties=false] - Determines whether unknown properties should be passed or ignored during serialization to JSON.
 */
export type SerializeOptions = {
  passUnknownProperties?: boolean;
};

/**
 * Represents a built-in constructor type in JavaScript.
 */
export type BuiltInConstructorType = StringConstructor | NumberConstructor | BooleanConstructor;

/**
 * A JsonConverter subclass, as passed to @JsonProperty.
 */
export type ConverterConstructor = new () => JsonConverter<any>;

/**
 * An arrow function returning a class, for classes that are not defined yet when the decorator runs.
 * This allows a class to reference itself, or two classes to reference each other.
 */
export type TypeReference = () => new () => any;

/**
 * The type the JSON property is deserialized to.
 * This can be a primitive type using JsonType, a class, an array of either, or a custom JsonConverter.
 */
export type DeserializeType =
  | ConverterConstructor
  | ConverterConstructor[]
  | Array<new () => any>
  | JsonType
  | JsonType[]
  | (new () => any)
  | TypeReference
  | TypeReference[]
  | BuiltInConstructorType
  | BuiltInConstructorType[];

/**
 * The type of the constructor.
 */
export type Constructor<T = {}> = new (...args: any[]) => T;

/**
 * The metadata for a JSON property.
 * @property {PropertyNullability} nullabilityMode - The nullability mode of the property.
 * @property {boolean} accessor - Whether the property is a standard `accessor`, whose storage is private to its class.
 * @property {boolean} array - Whether the property is an array.
 * @property {Function} classType - The type of the property if it is a class.
 * @property {JsonConverter} converter - The converter instance, if the property uses one.
 * @property {string} jsonProperty - The name of the property in the JSON.
 * @property {boolean} nested - Whether the property is a nested object.
 * @property {Function} resolve - Returns the metadata of the referenced class, if the type is a TypeReference.
 * @property {Array<new() => any> | JsonType | JsonType[] | (new() => any)} type - The type of the property.
 */
export type IJsonPropertyMetadata = {
  accessor?: boolean;
  array: boolean;
  classType?: new () => any;
  converter?: JsonConverter<any>;
  jsonProperty: string;
  nested: boolean;
  nullabilityMode?: PropertyNullability;
  resolve?: () => IJsonPropertyMetadata;
  type?: DeserializeType;
};

/**
 * Interface for defining options for JSON class.
 * @property {PropertyNullability} defaultNullabilityMode - The default nullability mode for properties.
 * @property {boolean} mapClassProperties - Whether to try and map JSON properties to class names by default.
 * This means you don't need to use @JsonProperty if the property name is the same as the class name.
 */
export type IJsonClassOptions = {
  defaultNullabilityMode?: PropertyNullability;
  mapClassProperties?: boolean;
  passUnknownProperties?: boolean;
};

/**
 * The metadata for a JSON class.
 * This is used to store the properties and mixins of a class.
 * @property {Array<new() => any>} mixins - The mixins of the class.
 * @property {IJsonClassOptions} options - The options of the class.
 * @property {Record<string, IJsonPropertyMetadata>} properties - The properties of the class, keyed by property name.
 */
export type IJsonClassMetadata = {
  mixins: Array<new () => any>;
  options: IJsonClassOptions;
  properties: Record<string, IJsonPropertyMetadata>;
};

/**
 * The nullability mode of a property.
 * @enum {number}
 * @property {number} MAP - Attempt to map null values.
 * @property {number} IGNORE - Ignore null values.
 * @property {number} PASS - Pass null values.
 */
export enum PropertyNullability {
  MAP = 0,
  IGNORE = 1,
  PASS = 2,
}

/**
 * The type of property that should be serialized. This is for JSON primitives.
 * @enum {string}
 * @property {string} STRING - A string.
 * @property {string} NUMBER - A number.
 * @property {string} BOOLEAN - A boolean.
 * @property {string} OBJECT - An object.
 * @property {string} ANY - Any type.
 */
export enum JsonType {
  ANY = "any",
  BOOLEAN = "boolean",
  NUMBER = "number",
  OBJECT = "object",
  STRING = "string",
}

// We export these as constants if users want to import them directly.

// A JSON string.
export const STRING = JsonType.STRING;
// A JSON number.
export const NUMBER = JsonType.NUMBER;
// A JSON boolean.
export const BOOLEAN = JsonType.BOOLEAN;
// A JSON object.
export const OBJECT = JsonType.OBJECT;
// Any JSON type.
export const ANY = JsonType.ANY;
