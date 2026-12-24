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

/**
 * Collects the properties of a class, its parents and their mixins. The first declaration of a property wins.
 * @param {object} instance The instance being serialized.
 * @param {Function} constructor The class to collect from.
 * @param {Map<string, IJsonPropertyMetadata>} properties The map to collect into, keyed by property name.
 * @param {boolean} isMixin Whether the class is a mixin. Mixin properties missing from the instance are skipped.
 * @returns {boolean} Whether any of the classes pass unknown properties.
 */
export const collectProperties = (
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

export type JsonRecord = Record<string, any>;

export const copyUnknownProperties = (from: JsonRecord, to: JsonRecord, knownKeys: Set<string>): void => {
  for (const key of Object.keys(from)) {
    // Assigning __proto__ would replace the prototype of the target.
    if (key !== "__proto__" && !knownKeys.has(key)) {
      to[key] = from[key];
    }
  }
};
