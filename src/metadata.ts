import { type IJsonClassMetadata, type IJsonClassOptions, type IJsonPropertyMetadata, PropertyNullability } from "./types";

/**
 * The key a class's metadata is stored under.
 *
 * Registered globally to share metadata between the ESM and CJS builds when both are loaded.
 * Change the version if the shape of the metadata becomes incompatible.
 */
export const MetadataKey: unique symbol = Symbol.for("@unnoen/untypedjson/v3/metadata");

/**
 * The key that marks a class as a JsonConverter, regardless of which build it came from.
 */
export const ConverterKey: unique symbol = Symbol.for("@unnoen/untypedjson/v3/converter");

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

export const resolveProperty = (properties: IJsonPropertyMetadata, options?: IJsonClassOptions): IJsonPropertyMetadata => {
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

export const prototypesOf = (prototype: object | null): object[] => {
  const prototypes: object[] = [];

  for (let current = prototype; current !== null && current !== Object.prototype; current = Object.getPrototypeOf(current)) {
    prototypes.push(current);
  }

  return prototypes;
};

const findMember = (hostPrototype: object, key: PropertyKey): PropertyDescriptor | undefined => {
  const owner = prototypesOf(hostPrototype).find((prototype) => {
    return Object.hasOwn(prototype, key);
  });

  return owner && Object.getOwnPropertyDescriptor(owner, key);
};

/**
 * Whether a class prototype, or one of its parents, has a getter, setter or method with this name.
 */
export const hasMember = (hostPrototype: object, key: PropertyKey): boolean => {
  return findMember(hostPrototype, key) !== undefined;
};

/**
 * Whether a class prototype, or one of its parents, has a method or a getter without a setter with this name.
 */
export const isReadOnlyMember = (hostPrototype: object, key: PropertyKey): boolean => {
  const member = findMember(hostPrototype, key);

  return member !== undefined && member.set === undefined;
};

/**
 * Collects the properties of a class, its parents and their mixins. The first declaration of a property wins.
 * The class and its parents are collected before any mixins, matching the priority used when deserializing.
 * @param {object} instance The instance being serialized.
 * @param {Function} constructor The class to collect from.
 * @param {Map<string, IJsonPropertyMetadata>} properties The map to collect into, keyed by property name.
 * @param {Function} isReplaced Whether the host replaces a property, when collecting a mixin. Properties missing from the instance are also skipped.
 * @returns {boolean} Whether any of the classes pass unknown properties.
 */
export const collectProperties = (
  instance: object,
  constructor: Function,
  properties: Map<string, IJsonPropertyMetadata>,
  isReplaced?: (key: string) => boolean,
): boolean => {
  const mixins: Array<new () => any> = [];
  let passUnknownProperties = false;
  let classConstructor = constructor;

  while (classConstructor !== null && classConstructor?.prototype !== Object.prototype) {
    const classMetadata: IJsonClassMetadata = GetOrCreateClassMetaData(classConstructor);

    passUnknownProperties ||= classMetadata.options?.passUnknownProperties === true;

    for (let index = classMetadata.mixins.length - 1; index >= 0; index--) {
      mixins.push(classMetadata.mixins[index]);
    }

    for (const [propertyKey, property] of Object.entries(classMetadata.properties)) {
      const skipped = isReplaced !== undefined && (isReplaced(propertyKey) || !(propertyKey in instance));

      if (!properties.has(propertyKey) && !skipped) {
        properties.set(propertyKey, resolveProperty(property, classMetadata.options));
      }
    }

    classConstructor = Object.getPrototypeOf(classConstructor);
  }

  const isReplacedByHost = (key: string): boolean => {
    return isReadOnlyMember(constructor.prototype, key) || isReplaced?.(key) === true;
  };

  for (const mixin of mixins) {
    ensureMixinRegistered(mixin);
    passUnknownProperties = collectProperties(instance, mixin, properties, isReplacedByHost) || passUnknownProperties;
  }

  return passUnknownProperties;
};

export type JsonRecord = Record<string, any>;

export const copyUnknownProperties = (from: JsonRecord, to: JsonRecord, knownKeys: Set<string>): void => {
  for (const key of Object.keys(from)) {
    // Assigning __proto__ would replace the prototype of the target.
    if (key !== "__proto__" && !knownKeys.has(key)) {
      to[key] = from[key];
    }
  }
};
