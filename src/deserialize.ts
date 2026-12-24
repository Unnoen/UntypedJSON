import { copyUnknownProperties, GetOrCreateClassMetaData, type JsonRecord, resolveProperty } from "./metadata";
import {
  type DeserializeOptions,
  type IJsonClassMetadata,
  type IJsonClassOptions,
  type IJsonPropertyMetadata,
  JsonType,
  PropertyNullability,
} from "./types";
import { isNullish, verifyNullability, verifyType } from "./validate";

const deserializeValue = (value: any, properties: IJsonPropertyMetadata, options?: DeserializeOptions): unknown => {
  const { classType, converter, nested } = properties;

  if (converter !== undefined) {
    return converter.Deserialize(value);
  }

  return nested ? DeserializeObject(value, classType!, options) : value;
};

/**
 * Maps a property from the JSON to an instance.
 * @param {string} propertyKey The property key.
 * @param {IJsonPropertyMetadata} properties The property metadata.
 * @param {object} json The JSON object to map from.
 * @param {object} instance The instance to map to.
 * @param {DeserializeOptions} options The options for deserialization.
 * @returns {void}
 */
const deserializeProperty = (
  propertyKey: string,
  properties: IJsonPropertyMetadata,
  json: JsonRecord,
  instance: JsonRecord,
  options?: DeserializeOptions,
): void => {
  const { array, converter, jsonProperty, nested, nullabilityMode } = properties;
  const defaultValue: unknown = instance[propertyKey];

  verifyType(propertyKey, properties, json, isNullish(defaultValue) ? undefined : typeof defaultValue);

  const value = json[jsonProperty];

  if (isNullish(value)) {
    if (nullabilityMode === PropertyNullability.IGNORE) {
      return;
    }

    if (nullabilityMode === PropertyNullability.PASS) {
      instance[propertyKey] = value;
      return;
    }
  }

  if (array && (converter !== undefined || nested)) {
    instance[propertyKey] = value.map((item: any) => {
      return deserializeValue(item, properties, options);
    });
    return;
  }

  instance[propertyKey] = deserializeValue(value, properties, options);
};

const ownMembers = (source: object): Array<[string, PropertyDescriptor]> => {
  return Object.entries(Object.getOwnPropertyDescriptors(source)).filter(([key]) => {
    return key !== "constructor";
  });
};

const prototypesOf = (prototype: object | null): object[] => {
  const prototypes: object[] = [];

  for (let current = prototype; current !== null && current !== Object.prototype; current = Object.getPrototypeOf(current)) {
    prototypes.push(current);
  }

  return prototypes;
};

/**
 * Collects the getters, setters and methods a mixin has but does not declare itself.
 * These come from its own mixins, which are defined on the instance, and from its parents, where the nearest one wins.
 * @param {Function} mixin The mixin class.
 * @param {object} mixinInstance The mapped instance of the mixin.
 * @returns {Map<string, PropertyDescriptor>} The members, keyed by name.
 */
const collectInheritedMembers = (mixin: Function, mixinInstance: object): Map<string, PropertyDescriptor> => {
  const nested = ownMembers(mixinInstance).filter(([, descriptor]) => {
    return !descriptor.enumerable;
  });
  const inherited = prototypesOf(Object.getPrototypeOf(mixin.prototype)).flatMap(ownMembers);
  const members = new Map(nested);

  for (const [key, descriptor] of inherited) {
    if (!members.has(key) && !Object.hasOwn(mixinInstance, key)) {
      members.set(key, descriptor);
    }
  }

  return members;
};

type MappedInstance<T> = {
  instance: T;
  knownKeys: Set<string>;
  mappedKeys: Set<string>;
  passUnknownProperties: boolean;
};

/**
 * Creates an instance of a class and maps every declared property onto it, including those of its parents and mixins.
 * Unknown properties are left to the caller, as they can only be identified once everything has been mapped.
 * @param {object} jsonObject The parsed JSON object.
 * @param {T} classReference The class to instantiate.
 * @param {DeserializeOptions} options The options for deserialization.
 * @returns {MappedInstance<T>} The instance, its mapped property names (alone, and combined with their JSON names), and whether to pass unknown properties.
 */
const mapInstance = <T extends object>(
  jsonObject: JsonRecord,
  classReference: new () => T,
  options?: DeserializeOptions,
): MappedInstance<T> => {
  const instance = new classReference();
  const instanceRecord = instance as JsonRecord;

  const declaredKeys = new Set<string>();
  const mappedKeys = new Set<string>();
  const knownKeys = new Set<string>();
  const inheritedMembers = new Map<string, PropertyDescriptor>();
  let classPropertyOptions: IJsonClassOptions | undefined;
  let passUnknownProperties = false;
  let classConstructor = classReference;

  while (classConstructor !== null && classConstructor?.prototype !== Object.prototype) {
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(classConstructor);

    passUnknownProperties ||= classMetadata.options?.passUnknownProperties === true || options?.passUnknownProperties === true;

    const classMembers = new Map<string, PropertyDescriptor>();

    for (const mixin of classMetadata.mixins) {
      const mapped = mapInstance(jsonObject, mixin, options);
      Object.assign(instance, mapped.instance);

      passUnknownProperties ||= mapped.passUnknownProperties;
      for (const key of mapped.knownKeys) {
        knownKeys.add(key);
      }
      for (const key of mapped.mappedKeys) {
        mappedKeys.add(key);
      }

      const mixinProperties = GetOrCreateClassMetaData(mixin).properties;
      for (const [mixinKey, property] of Object.entries(mixinProperties)) {
        if (property.accessor) {
          const value: unknown = Reflect.get(mapped.instance, mixinKey);
          Object.defineProperty(instance, mixinKey, { configurable: true, enumerable: true, value, writable: true });
        }
      }

      const mixinKeys = Object.getOwnPropertyNames(mixin.prototype);
      for (const mixinKey of mixinKeys) {
        const descriptor = Object.getOwnPropertyDescriptor(mixin.prototype, mixinKey);
        if (descriptor !== undefined && mixinKey !== "constructor" && !mixinProperties[mixinKey]?.accessor) {
          Object.defineProperty(instance, mixinKey, descriptor);
        }
      }

      for (const [key, descriptor] of collectInheritedMembers(mixin, mapped.instance)) {
        classMembers.set(key, descriptor);
      }
    }

    for (const [key, descriptor] of classMembers) {
      if (!inheritedMembers.has(key)) {
        inheritedMembers.set(key, descriptor);
      }
    }

    const propertyKeys = Object.keys(classMetadata.properties);

    for (const propertyKey of propertyKeys) {
      if (declaredKeys.has(propertyKey)) {
        continue;
      }

      const property = resolveProperty(classMetadata.properties[propertyKey], classMetadata.options);

      declaredKeys.add(propertyKey);
      mappedKeys.add(propertyKey);
      knownKeys.add(propertyKey).add(property.jsonProperty);
      verifyNullability(property, jsonObject);
      deserializeProperty(propertyKey, property, jsonObject, instance, options);
    }

    if (classMetadata.options?.mapClassProperties || options?.mapClassProperties) {
      classPropertyOptions ??= classMetadata.options;
    }

    classConstructor = Object.getPrototypeOf(classConstructor);
  }

  if (classPropertyOptions !== undefined) {
    for (const classProperty of Object.keys(instance)) {
      if (mappedKeys.has(classProperty)) {
        continue;
      }

      const property: IJsonPropertyMetadata = {
        array: Array.isArray(instanceRecord[classProperty]),
        jsonProperty: classProperty,
        nested: false,
        nullabilityMode: classPropertyOptions.defaultNullabilityMode ?? PropertyNullability.MAP,
        type: JsonType.ANY,
      };

      mappedKeys.add(classProperty);
      knownKeys.add(classProperty);
      verifyNullability(property, jsonObject);
      deserializeProperty(classProperty, property, jsonObject, instance, options);
    }
  }

  const hostPrototypes = prototypesOf(Object.getPrototypeOf(instance));

  for (const [key, descriptor] of inheritedMembers) {
    const declared = [instance, ...hostPrototypes].some((source) => {
      return Object.hasOwn(source, key);
    });

    if (!declared) {
      Object.defineProperty(instance, key, descriptor);
    }
  }

  return { instance, knownKeys, mappedKeys, passUnknownProperties };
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

  if (typeof jsonObject !== "object" || jsonObject === null) {
    throw new TypeError(`json is not an object or string. It is ${jsonObject === null ? "null" : `a ${typeof jsonObject}`}.`);
  }

  const { instance, knownKeys, passUnknownProperties } = mapInstance(jsonObject, classReference, options);

  if (passUnknownProperties) {
    copyUnknownProperties(jsonObject, instance, knownKeys);
  }

  return instance;
};
