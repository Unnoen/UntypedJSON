import { GetOrCreateClassMetaData } from "./helpers";
import {
  type DeserializeOptions,
  type DeserializeType,
  type IJsonClassMetadata,
  type IJsonPropertyMetadata,
  JsonType,
  PropertyNullability,
  type SerializeOptions,
} from "./types";

type JsonRecord = Record<string, any>;

const describeType = (type: unknown): string => {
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
const verifyNullability = (properties: IJsonPropertyMetadata, json: JsonRecord): void => {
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
    throw new ReferenceError(`Property ${jsonProperty} is not defined in the JSON.\r\n${JSON.stringify(json, null, 4)}`);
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
const verifyType = (propertyKey: string, properties: IJsonPropertyMetadata, json: JsonRecord, inferredType?: string): void => {
  const { jsonProperty, nullabilityMode } = properties;

  if (properties.converter !== undefined) {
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
      if ((typeof item !== arrayType && typeof arrayType !== "function") || (typeof arrayType === "function" && typeof item !== "object")) {
        throw new TypeError(`Property ${jsonProperty} is not an array of ${describeType(arrayType)}. It is an array of ${typeof item}.`);
      }
    }

    return;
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

/**
 * Maps a property from one object to another. This is used for serialization and deserialization.
 * @param {string} propertyKey The property key.
 * @param {IJsonPropertyMetadata} properties The property metadata.
 * @param {any} fromObject The object to map from.
 * @param {any} toObject The object to map to.
 * @param {boolean} serialize Whether to serialize or deserialize.
 * @param {DeserializeOptions | SerializeOptions} options The options for deserialization or serialization.
 * @returns {void}
 */
const mapObjectProperty = (
  propertyKey: string,
  properties: IJsonPropertyMetadata,
  fromObject: any,
  toObject: any,
  serialize: boolean = false,
  options?: DeserializeOptions | SerializeOptions,
): void => {
  const { jsonProperty, array, nested, classType, converter, nullabilityMode } = properties;

  const fromKey = serialize ? propertyKey : jsonProperty;
  const toKey = serialize ? jsonProperty : propertyKey;

  if (!serialize) {
    const inferredType = toObject[toKey] === null || toObject[toKey] === undefined ? undefined : typeof toObject[toKey];
    verifyType(propertyKey, properties, fromObject, inferredType);
  }

  const value = fromObject[fromKey];

  if (value === null || value === undefined) {
    if (nullabilityMode === PropertyNullability.IGNORE) {
      return;
    }

    if (nullabilityMode === PropertyNullability.PASS) {
      toObject[toKey] = value;
      return;
    }
  }

  if (converter !== undefined) {
    toObject[toKey] = array
      ? value.map((item: any) => {
          return serialize ? converter.Serialize(item) : converter.Deserialize(item);
        })
      : serialize
        ? converter.Serialize(value)
        : converter.Deserialize(value);

    return;
  }

  if (nested) {
    toObject[toKey] = array
      ? value.map((item: any) => {
          return serialize ? SerializeObject(item, options) : DeserializeObject(item, classType!, options);
        })
      : serialize
        ? SerializeObject(value, options)
        : DeserializeObject(value, classType!, options);

    return;
  }

  toObject[toKey] = value;
};

/**
 * Deserializes a JSON object into an instance of a class.
 * @template T
 * @param {object | string} json The JSON object to deserialize. Can be a string or an object.
 * @param {T} classReference The class reference to deserialize the JSON object into.
 * @param {DeserializeOptions} options The options for deserialization.
 * @returns {T} The deserialized instance of the class.
 * @throws {TypeError} If the JSON object is not an object or string.
 * @throws {ReferenceError} If the property is not defined in the JSON.
 */
export const DeserializeObject = <T extends object>(
  json: object | string,
  classReference: new () => T,
  options?: DeserializeOptions,
): T => {
  const jsonObject: JsonRecord = typeof json === "string" ? JSON.parse(json) : json;

  if (typeof jsonObject !== "object") {
    throw new TypeError("json is not an object or string.");
  }

  const instance = new classReference();
  const instanceRecord = instance as JsonRecord;

  let classConstructor = classReference;

  while (classConstructor !== null && classConstructor?.prototype !== Object.prototype) {
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(classConstructor);

    for (const mixin of classMetadata.mixins) {
      const mixinObject = DeserializeObject(jsonObject, mixin, options);
      Object.assign(instance, mixinObject);

      const mixinKeys = Object.getOwnPropertyNames(mixin.prototype);
      for (const mixinKey of mixinKeys) {
        const descriptor = Object.getOwnPropertyDescriptor(mixin.prototype, mixinKey);
        if (descriptor !== undefined && mixinKey !== "constructor") {
          Object.defineProperty(instance, mixinKey, descriptor);
        }
      }
    }

    const propertyKeys = Object.keys(classMetadata.properties);

    for (const propertyKey of propertyKeys) {
      classMetadata.properties[propertyKey].nullabilityMode ??= classMetadata.options?.defaultNullabilityMode ?? PropertyNullability.MAP;
      verifyNullability(classMetadata.properties[propertyKey], jsonObject);
      mapObjectProperty(propertyKey, classMetadata.properties[propertyKey], jsonObject, instance, false, options);
    }

    if (classConstructor?.prototype !== undefined) {
      if (classMetadata.options?.mapClassProperties || options?.mapClassProperties) {
        const classProperties = Object.keys(instance);

        for (const classProperty of classProperties) {
          if (!propertyKeys.includes(classProperty)) {
            const propertyMetadata: IJsonPropertyMetadata = {
              array: Array.isArray(instanceRecord[classProperty]),
              jsonProperty: classProperty,
              nested: false,
              nullabilityMode: classMetadata.options?.defaultNullabilityMode ?? PropertyNullability.MAP,
              type: JsonType.ANY,
            };

            verifyNullability(propertyMetadata, jsonObject);
            mapObjectProperty(classProperty, propertyMetadata, jsonObject, instance, false, options);
          }
        }
      }

      if (classMetadata.options?.passUnknownProperties || options?.passUnknownProperties) {
        const unknownProperties = Object.keys(jsonObject).filter((key) => {
          return !Object.values(classMetadata.properties).some((property) => {
            return property.jsonProperty === key;
          });
        });

        for (const unknownProperty of unknownProperties) {
          instanceRecord[unknownProperty] = jsonObject[unknownProperty];
        }
      }
    }

    classConstructor = Object.getPrototypeOf(classConstructor);
  }

  return instance;
};

/**
 * Serializes an instance of a class into a JSON object.
 * @param {object} instance The instance of the class to serialize.
 * @param {SerializeOptions} options The options for serialization.
 * @returns {object} The serialized JSON object.
 */
export const SerializeObject = (instance: object, options?: SerializeOptions): object => {
  const json: JsonRecord = {};
  const instanceRecord = instance as JsonRecord;

  let classConstructor = instance.constructor;

  while (classConstructor !== null && classConstructor?.prototype !== Object.prototype) {
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(classConstructor);

    const propertyKeys = Object.keys(classMetadata.properties);

    for (const propertyKey of propertyKeys) {
      mapObjectProperty(propertyKey, classMetadata.properties[propertyKey], instance, json, true, options);
    }

    if (options?.passUnknownProperties && classConstructor === instance.constructor) {
      const unknownProperties = Object.keys(instance).filter((key) => {
        return !propertyKeys.includes(key);
      });

      for (const unknownProperty of unknownProperties) {
        json[unknownProperty] = instanceRecord[unknownProperty];
      }
    }

    classConstructor = Object.getPrototypeOf(classConstructor);
  }

  return json;
};
