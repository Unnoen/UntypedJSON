import { type JsonRecord } from "./metadata";
import { type DeserializeType, type IJsonPropertyMetadata, JsonType, PropertyNullability } from "./types";

export const isNullish = (value: unknown): value is null | undefined => {
  return value === null || value === undefined;
};

export const describeValue = (value: unknown): string => {
  if (value === null) {
    return "null";
  }

  return Array.isArray(value) ? "array" : typeof value;
};

/**
 * Describes a value with its article, such as "an array" or "a string".
 */
export const describeValueWithArticle = (value: unknown): string => {
  const description = describeValue(value);

  if (description === "null" || description === "undefined") {
    return description;
  }

  return `${/^[aeiou]/.test(description) ? "an" : "a"} ${description}`;
};

const describeType = (type: unknown): string => {
  if (Array.isArray(type)) {
    return `${type.map(describeType).join(" | ")}[]`;
  }

  return typeof type === "function" ? type.name : String(type);
};

/**
 * Verifies that the JSON object has all the required properties.
 * @param {IJsonPropertyMetadata} properties The property metadata.
 * @param {object} json The JSON object.
 * @returns {void}
 * @throws {ReferenceError} If the property is not defined in the JSON.
 * @throws {TypeError} If the property is null and nullability mode is MAP.
 */
export const verifyNullability = (properties: IJsonPropertyMetadata, json: JsonRecord): void => {
  const { nullabilityMode, jsonProperty } = properties;

  if (nullabilityMode === PropertyNullability.IGNORE && (json[jsonProperty] === null || json[jsonProperty] === undefined)) {
    return;
  }

  if (nullabilityMode === PropertyNullability.PASS && (json[jsonProperty] === null || json[jsonProperty] === undefined)) {
    return;
  }

  if (nullabilityMode === PropertyNullability.MAP && json[jsonProperty] === null) {
    throw new TypeError(`Property ${jsonProperty} is not a ${describeType(properties.type)}. It is null.`);
  }

  if (!Object.prototype.hasOwnProperty.call(json, jsonProperty)) {
    throw new ReferenceError(`Property ${jsonProperty} is not defined in the JSON.`);
  }
};

/**
 * Verifies that the type of the property is correct.
 * @param {string} propertyKey The property key.
 * @param {IJsonPropertyMetadata} properties The property metadata.
 * @param {object} json The JSON object.
 * @param {string} inferredType The inferred type from the default property value.
 * @returns {void}
 * @throws {TypeError} If the type is incorrect or the property is an array of multiple types.
 */
export const verifyType = (propertyKey: string, properties: IJsonPropertyMetadata, json: JsonRecord, inferredType?: string): void => {
  const { jsonProperty, nullabilityMode } = properties;

  if (properties.converter !== undefined) {
    const value = json[jsonProperty];
    const allowed = isNullish(value) && nullabilityMode !== PropertyNullability.MAP;

    if (properties.array && !allowed && !Array.isArray(value)) {
      throw new TypeError(`Property ${jsonProperty} is not an array. It is a ${describeValue(value)}.`);
    }

    return;
  }

  let type: DeserializeType | string | undefined = properties.type;

  if (type === undefined && inferredType === undefined) {
    throw new TypeError(`Property ${propertyKey} does not have a type and cannot be inferred from the default value.`);
  }

  if (type === JsonType.ANY && inferredType === undefined) {
    return;
  }

  if (inferredType !== undefined && type === undefined) {
    type = inferredType;
  }

  if (
    (typeof json[jsonProperty] === "undefined" || json[jsonProperty] === null) &&
    (nullabilityMode === PropertyNullability.IGNORE || nullabilityMode === PropertyNullability.PASS)
  ) {
    return;
  }

  if (Array.isArray(type)) {
    if (!Array.isArray(json[jsonProperty])) {
      throw new TypeError(`Property ${jsonProperty} is not an array. It is a ${typeof json[jsonProperty]}.`);
    }

    if (type.length !== 1) {
      throw new TypeError(`Property ${jsonProperty} is an array of multiple types. This is not supported.`);
    }

    const arrayType = type[0];
    if (arrayType === JsonType.ANY) {
      return;
    }

    for (const item of json[jsonProperty]) {
      const matches = typeof arrayType === "function" ? describeValue(item) === "object" : typeof item === arrayType;

      if (!matches) {
        throw new TypeError(
          `Property ${jsonProperty} is not an array of ${describeType(arrayType)}. It is an array of ${describeValue(item)}.`,
        );
      }
    }

    return;
  }

  if (typeof type === "function" && Array.isArray(json[jsonProperty])) {
    throw new TypeError(`Property ${jsonProperty} is not an object. It is an array.`);
  }

  if (typeof type === "function" && typeof json[jsonProperty] !== "object") {
    throw new TypeError(`Property ${jsonProperty} is not an object. It is a ${typeof json[jsonProperty]}.`);
  } else if (typeof type === "function" && typeof json[jsonProperty] === "object") {
    return;
  }

  if (type !== typeof json[jsonProperty] && type !== JsonType.ANY) {
    throw new TypeError(
      `Property ${jsonProperty} is not a ${describeType(type)}${inferredType ? " (inferred)" : ""}. It is a ${typeof json[jsonProperty]}.`,
    );
  }
};
