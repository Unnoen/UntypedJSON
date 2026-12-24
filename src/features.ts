import { GetOrCreateClassMetaData } from "./helpers";
import {
  type DeserializeOptions,
  type DeserializeType,
  type IJsonClassOptions,
  type IJsonClassMetadata,
  type IJsonPropertyMetadata,
  JsonType,
  PropertyNullability,
  type SerializeOptions,
} from "./types";

type JsonRecord = Record<string, any>;

const isNullish = (value: unknown): value is null | undefined => {
  return value === null || value === undefined;
};

const describeValue = (value: unknown): string => {
  return value === null ? "null" : typeof value;
};

const copyUnknownProperties = (from: JsonRecord, to: JsonRecord, knownKeys: Set<string>): void => {
  for (const key of Object.keys(from)) {
    // Assigning __proto__ would replace the prototype of the target.
    if (key !== "__proto__" && !knownKeys.has(key)) {
      to[key] = from[key];
    }
  }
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
const verifyType = (propertyKey: string, properties: IJsonPropertyMetadata, json: JsonRecord, inferredType?: string): void => {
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
      const matches = typeof arrayType === "function" ? typeof item === "object" && item !== null : typeof item === arrayType;

      if (!matches) {
        throw new TypeError(
          `Property ${jsonProperty} is not an array of ${describeType(arrayType)}. It is an array of ${describeValue(item)}.`,
        );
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

    if (serialize && (array || nested)) {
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
          if (!serialize) {
            return DeserializeObject(item, classType!, options);
          }

          return isNullish(item) ? item : SerializeObject(item, options);
        })
      : serialize
        ? SerializeObject(value, options)
        : DeserializeObject(value, classType!, options);

    return;
  }

  toObject[toKey] = value;
};

const resolveProperty = (properties: IJsonPropertyMetadata, options?: IJsonClassOptions): IJsonPropertyMetadata => {
  const resolved = properties.resolve?.() ?? properties;

  return {
    ...resolved,
    nullabilityMode: resolved.nullabilityMode ?? options?.defaultNullabilityMode ?? PropertyNullability.MAP,
  };
};

const instantiatedMixins = new WeakSet<Function>();

/**
 * Standard field decorators only register their metadata once the class has been instantiated.
 */
const ensureMixinRegistered = (mixin: new () => any): void => {
  if (!instantiatedMixins.has(mixin)) {
    Reflect.construct(mixin, []);
    instantiatedMixins.add(mixin);
  }
};

/**
 * Collects the properties of a class, its parents and their mixins. The first declaration of a property wins.
 * @param {object} instance The instance being serialized.
 * @param {Function} constructor The class to collect from.
 * @param {Map<string, IJsonPropertyMetadata>} properties The map to collect into, keyed by property name.
 * @param {boolean} isMixin Whether the class is a mixin. Mixin properties missing from the instance are skipped.
 * @returns {boolean} Whether any of the classes pass unknown properties.
 */
const collectProperties = (
  instance: object,
  constructor: Function,
  properties: Map<string, IJsonPropertyMetadata>,
  isMixin: boolean = false,
): boolean => {
  let passUnknownProperties = false;
  let classConstructor = constructor;

  while (classConstructor !== null && classConstructor?.prototype !== Object.prototype) {
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(classConstructor);

    passUnknownProperties ||= classMetadata.options?.passUnknownProperties === true;

    for (const [propertyKey, property] of Object.entries(classMetadata.properties)) {
      if (!properties.has(propertyKey) && (!isMixin || propertyKey in instance)) {
        properties.set(propertyKey, resolveProperty(property, classMetadata.options));
      }
    }

    for (let index = classMetadata.mixins.length - 1; index >= 0; index--) {
      const mixin = classMetadata.mixins[index];

      ensureMixinRegistered(mixin);
      passUnknownProperties = collectProperties(instance, mixin, properties, true) || passUnknownProperties;
    }

    classConstructor = Object.getPrototypeOf(classConstructor);
  }

  return passUnknownProperties;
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
      mapObjectProperty(propertyKey, property, jsonObject, instance, false, options);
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
      mapObjectProperty(classProperty, property, jsonObject, instance, false, options);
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

/**
 * Serializes an instance of a class into a JSON object.
 * @param {object} instance The instance of the class to serialize.
 * @param {SerializeOptions} options The options for serialization.
 * @returns {object} The serialized JSON object.
 */
export const SerializeObject = (instance: object, options?: SerializeOptions): object => {
  if (isNullish(instance)) {
    throw new TypeError(`instance is not an object. It is ${describeValue(instance)}.`);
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
    mapObjectProperty(propertyKey, property, instance, json, true, options);
  }

  if (passUnknownProperties) {
    copyUnknownProperties(instance, json, knownKeys);
  }

  return json;
};
