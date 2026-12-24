import { collectProperties, copyUnknownProperties, type JsonRecord } from "./metadata";
import { type IJsonPropertyMetadata, PropertyNullability, type SerializeOptions } from "./types";
import { describeValue, isNullish } from "./validate";

const serializeValue = (value: any, properties: IJsonPropertyMetadata, options?: SerializeOptions): unknown => {
  const { converter, nested } = properties;

  if (converter !== undefined) {
    return converter.Serialize(value);
  }

  return nested && !isNullish(value) ? SerializeObject(value, options) : value;
};

/**
 * Maps a property from an instance to the JSON.
 * @param {string} propertyKey The property key.
 * @param {IJsonPropertyMetadata} properties The property metadata.
 * @param {object} instance The instance to map from.
 * @param {object} json The JSON object to map to.
 * @param {SerializeOptions} options The options for serialization.
 * @returns {void}
 */
const serializeProperty = (
  propertyKey: string,
  properties: IJsonPropertyMetadata,
  instance: JsonRecord,
  json: JsonRecord,
  options?: SerializeOptions,
): void => {
  const { array, converter, jsonProperty, nested, nullabilityMode } = properties;
  const value = instance[propertyKey];

  if (isNullish(value)) {
    if (nullabilityMode === PropertyNullability.IGNORE) {
      return;
    }

    if (nullabilityMode === PropertyNullability.PASS || array) {
      json[jsonProperty] = value;
      return;
    }
  }

  if (array && (converter !== undefined || nested)) {
    json[jsonProperty] = value.map((item: any) => {
      return serializeValue(item, properties, options);
    });
    return;
  }

  json[jsonProperty] = serializeValue(value, properties, options);
};

/**
 * Serializes an array of class instances into a JSON array.
 * @param {object[]} instance The instances to serialize.
 * @param {SerializeOptions} options The options for serialization, applied to every item.
 * @returns {object[]} The serialized JSON array.
 */
export function SerializeObject(instance: readonly object[], options?: SerializeOptions): object[];
/**
 * Serializes an instance of a class into a JSON object.
 * @param {object} instance The instance of the class to serialize.
 * @param {SerializeOptions} options The options for serialization.
 * @returns {object} The serialized JSON object.
 */
export function SerializeObject(instance: object, options?: SerializeOptions): object;
export function SerializeObject(instance: object, options?: SerializeOptions): object {
  if (isNullish(instance)) {
    throw new TypeError(`instance is not an object. It is ${describeValue(instance)}.`);
  }

  if (Array.isArray(instance)) {
    return instance.map((item: object) => {
      return SerializeObject(item, options);
    });
  }

  const json: JsonRecord = {};
  const constructor: Function | undefined = Object.getPrototypeOf(instance)?.constructor;

  if (constructor === undefined || constructor === Object) {
    return json;
  }

  const properties = new Map<string, IJsonPropertyMetadata>();
  const passUnknownProperties = collectProperties(instance, constructor, properties) || options?.passUnknownProperties;
  const knownKeys = new Set<string>();

  for (const [propertyKey, property] of properties) {
    knownKeys.add(propertyKey).add(property.jsonProperty);
    serializeProperty(propertyKey, property, instance, json, options);
  }

  if (passUnknownProperties) {
    copyUnknownProperties(instance, json, knownKeys);
  }

  return json;
}
