import {
  copyUnknownProperties,
  GetOrCreateClassMetaData,
  hasMember,
  isReadOnlyMember,
  type JsonRecord,
  prototypesOf,
  resolveProperty,
} from "./metadata";
import {
  type DeserializeOptions,
  type IJsonClassMetadata,
  type IJsonClassOptions,
  type IJsonPropertyMetadata,
  JsonType,
  PropertyNullability,
} from "./types";
import { describeValue, describeValueWithArticle, isNullish, verifyNullability, verifyType } from "./validate";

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
 * @returns {boolean} Whether a value was assigned.
 */
const deserializeProperty = (
  propertyKey: string,
  properties: IJsonPropertyMetadata,
  json: JsonRecord,
  instance: JsonRecord,
  options?: DeserializeOptions,
): boolean => {
  const { array, converter, jsonProperty, nested, nullabilityMode } = properties;
  const defaultValue: unknown = instance[propertyKey];

  verifyType(propertyKey, properties, json, isNullish(defaultValue) ? undefined : typeof defaultValue);

  const value = json[jsonProperty];

  if (isNullish(value)) {
    if (nullabilityMode === PropertyNullability.IGNORE) {
      return false;
    }

    if (nullabilityMode === PropertyNullability.PASS) {
      instance[propertyKey] = value;
      return true;
    }
  }

  if (array && (converter !== undefined || nested)) {
    instance[propertyKey] = value.map((item: any) => {
      return deserializeValue(item, properties, options);
    });
    return true;
  }

  instance[propertyKey] = deserializeValue(value, properties, options);
  return true;
};

const ownMembers = (source: object): Array<[string, PropertyDescriptor]> => {
  return Object.entries(Object.getOwnPropertyDescriptors(source)).filter(([key]) => {
    return key !== "constructor";
  });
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
  ignoredKeys: Set<string>;
  instance: T;
  knownKeys: Set<string>;
  mappedKeys: Set<string>;
  passUnknownProperties: boolean;
};

/**
 * Copies the values of a mapped mixin onto its host.
 * Undecorated fields, and properties the JSON had no value for, only fill in what the host leaves undefined.
 * @param {object} host The instance to copy to.
 * @param {Function} mixin The mixin class.
 * @param {MappedInstance<object>} mapped The mapped instance of the mixin.
 * @returns {void}
 */
const copyMixinValues = (host: JsonRecord, mixin: Function, mapped: MappedInstance<object>): void => {
  const source = mapped.instance as JsonRecord;
  const { properties } = GetOrCreateClassMetaData(mixin);
  const hostPrototype: object = Object.getPrototypeOf(host);
  const isEnumerable = (key: PropertyKey): boolean => {
    return Object.prototype.propertyIsEnumerable.call(source, key);
  };

  for (const key of mapped.mappedKeys) {
    if (mapped.ignoredKeys.has(key) && host[key] !== undefined) {
      continue;
    }

    // Mapped getters and setters are copied as members instead, unless the host has its own value or setter.
    const copyable = isEnumerable(key) || properties[key]?.accessor || host[key] !== undefined || hasMember(hostPrototype, key);

    if (copyable && (source[key] !== undefined || !(key in host))) {
      host[key] = source[key];
    }
  }

  for (const key of Reflect.ownKeys(source)) {
    const mapsKey = typeof key === "string" && mapped.mappedKeys.has(key);

    if (!mapsKey && isEnumerable(key) && Reflect.get(host, key) === undefined && !isReadOnlyMember(hostPrototype, key)) {
      Reflect.set(host, key, Reflect.get(source, key));
    }
  }
};

/**
 * Creates an instance of a class and maps every declared property onto it, including those of its parents and mixins.
 * Unknown properties are left to the caller, as they can only be identified once everything has been mapped.
 * @param {object} jsonObject The parsed JSON object.
 * @param {T} classReference The class to instantiate.
 * @param {DeserializeOptions} options The options for deserialization.
 * @param {Function} isReplaced Whether the host replaces a property, when mapping a mixin. Replaced properties are not mapped.
 * @returns {MappedInstance<T>} The instance, its mapped property names (alone, and combined with their JSON names), the ones left at their default, and whether to pass unknown properties.
 */
const mapInstance = <T extends object>(
  jsonObject: JsonRecord,
  classReference: new () => T,
  options?: DeserializeOptions,
  isReplaced?: (key: string) => boolean,
): MappedInstance<T> => {
  const instance = new classReference();
  const instanceRecord = instance as JsonRecord;

  const declaredKeys = new Set<string>();
  const mappedKeys = new Set<string>();
  const knownKeys = new Set<string>();
  const ignoredKeys = new Set<string>();
  const mixins: Array<new () => any> = [];
  let classPropertyOptions: IJsonClassOptions | undefined;
  let passUnknownProperties = false;
  let classConstructor = classReference;

  while (classConstructor !== null && classConstructor?.prototype !== Object.prototype) {
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(classConstructor);

    passUnknownProperties ||= classMetadata.options?.passUnknownProperties === true || options?.passUnknownProperties === true;

    for (let index = classMetadata.mixins.length - 1; index >= 0; index--) {
      mixins.push(classMetadata.mixins[index]);
    }

    for (const [propertyKey, declared] of Object.entries(classMetadata.properties)) {
      if (declaredKeys.has(propertyKey) || isReplaced?.(propertyKey)) {
        continue;
      }

      const property = resolveProperty(declared, classMetadata.options);

      declaredKeys.add(propertyKey);
      mappedKeys.add(propertyKey);
      knownKeys.add(propertyKey).add(property.jsonProperty);
      verifyNullability(property, jsonObject);

      if (!deserializeProperty(propertyKey, property, jsonObject, instance, options)) {
        ignoredKeys.add(propertyKey);
      }
    }

    if (classMetadata.options?.mapClassProperties || options?.mapClassProperties) {
      classPropertyOptions ??= classMetadata.options;
    }

    classConstructor = Object.getPrototypeOf(classConstructor);
  }

  const directMembers = new Map<string, PropertyDescriptor>();
  const inheritedMembers = new Map<string, PropertyDescriptor>();
  const isReplacedByHost = (key: string): boolean => {
    return mappedKeys.has(key) || isReadOnlyMember(classReference.prototype, key) || isReplaced?.(key) === true;
  };

  // Ordered by priority, starting with the last mixin of the most derived class.
  for (const mixin of mixins) {
    const mapped: MappedInstance<object> = mapInstance(jsonObject, mixin, options, isReplacedByHost);
    const { properties } = GetOrCreateClassMetaData(mixin);

    copyMixinValues(instance, mixin, mapped);
    passUnknownProperties ||= mapped.passUnknownProperties;

    for (const key of mapped.ignoredKeys) {
      ignoredKeys.add(key);
    }

    for (const key of mapped.knownKeys) {
      knownKeys.add(key);
    }

    for (const key of mapped.mappedKeys) {
      mappedKeys.add(key);
    }

    for (const [key, descriptor] of ownMembers(mixin.prototype)) {
      if (!directMembers.has(key) && !properties[key]?.accessor) {
        directMembers.set(key, descriptor);
      }
    }

    for (const [key, descriptor] of collectInheritedMembers(mixin, mapped.instance)) {
      if (!inheritedMembers.has(key)) {
        inheritedMembers.set(key, descriptor);
      }
    }
  }

  if (classPropertyOptions !== undefined) {
    for (const classProperty of Object.keys(instance)) {
      if (mappedKeys.has(classProperty) || isReplaced?.(classProperty)) {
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

      if (!deserializeProperty(classProperty, property, jsonObject, instance, options)) {
        ignoredKeys.add(classProperty);
      }
    }
  }

  for (const [key, descriptor] of new Map([...inheritedMembers, ...directMembers])) {
    // A field the host only declares for typing is an own property that is undefined.
    const hasValue = Object.hasOwn(instance, key) && instanceRecord[key] !== undefined;

    if (!declaredKeys.has(key) && !hasValue && !hasMember(classReference.prototype, key)) {
      Object.defineProperty(instance, key, descriptor);
    }
  }

  return { ignoredKeys, instance, knownKeys, mappedKeys, passUnknownProperties };
};

const deserializeArray = <T extends object>(
  json: unknown,
  classReferences: ReadonlyArray<new () => T>,
  options?: DeserializeOptions,
): T[] => {
  const [classReference] = classReferences;

  if (classReferences.length !== 1) {
    throw new TypeError("The class reference must contain exactly one class.");
  }

  if (!Array.isArray(json)) {
    throw new TypeError(`json is not an array of ${classReference.name}. It is ${describeValueWithArticle(json)}.`);
  }

  return json.map((item: any, index) => {
    if (describeValue(item) !== "object") {
      throw new TypeError(`json is not an array of ${classReference.name}. Item ${index} is ${describeValueWithArticle(item)}.`);
    }

    return DeserializeObject(item, classReference, options);
  });
};

/**
 * Deserializes a JSON array into an array of class instances.
 * @template T
 * @param {object | string} json The JSON array to deserialize. Can be a string or an array.
 * @param {T[]} classReference The class to deserialize each item into, wrapped in an array.
 * @param {DeserializeOptions} options The options for deserialization, applied to every item.
 * @returns {T[]} The deserialized instances of the class.
 * @throws {TypeError} If the JSON is not an array of objects.
 * @throws {ReferenceError} If a property is not defined in the JSON.
 */
export function DeserializeObject<T extends object>(
  json: object | string,
  classReference: readonly [new () => T],
  options?: DeserializeOptions,
): T[];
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
export function DeserializeObject<T extends object>(json: object | string, classReference: new () => T, options?: DeserializeOptions): T;
export function DeserializeObject<T extends object>(
  json: object | string,
  classReference: (new () => T) | readonly [new () => T],
  options?: DeserializeOptions,
): T | T[] {
  const parsed: unknown = typeof json === "string" ? JSON.parse(json) : json;

  if (typeof classReference !== "function") {
    return deserializeArray(parsed, classReference, options);
  }

  if (typeof parsed !== "object" || parsed === null) {
    throw new TypeError(`json is not an object or string. It is ${describeValueWithArticle(parsed)}.`);
  }

  if (Array.isArray(parsed)) {
    throw new TypeError(`json is an array. Use [${classReference.name}] to deserialize an array.`);
  }

  const { instance, knownKeys, passUnknownProperties } = mapInstance(parsed, classReference, options);

  if (passUnknownProperties) {
    copyUnknownProperties(parsed, instance, knownKeys);
  }

  return instance;
}
