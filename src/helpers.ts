import { type BuiltInConstructorType, type IJsonClassMetadata, type IJsonPropertyMetadata } from "./types";

/**
 * A unique symbol representing the key for accessing metadata in an object.
 */
export const MetadataKey = Symbol("UntypedJSONMetadata");

export type MetadataCarrier = {
  [MetadataKey]?: IJsonClassMetadata;
};

const hasClassMetaData = (constructor: Function): constructor is Function & Required<MetadataCarrier> => {
  return Object.prototype.hasOwnProperty.call(constructor, MetadataKey);
};

/**
 * Retrieves or creates metadata for a class.
 * @param {Function} constructor - The class constructor.
 * @returns {IJsonClassMetadata} - The class metadata.
 */
export const GetOrCreateClassMetaData = (constructor: Function): IJsonClassMetadata => {
  if (hasClassMetaData(constructor)) {
    return constructor[MetadataKey];
  }

  const properties: Record<string, IJsonPropertyMetadata> = Object.create(null);

  return {
    mixins: [],
    options: {},
    properties,
  };
};

/**
 * Check if a given type is a built-in type (String, Number, Boolean).
 * @param {any} type - The type to check.
 * @returns {boolean} - True if the given type is a built-in type, false otherwise.
 */
export const isBuiltInType = (type: any): type is BuiltInConstructorType => {
  return type === String || type === Number || type === Boolean;
};
