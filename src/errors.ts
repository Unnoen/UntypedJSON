/**
 * Thrown when the JSON does not match the class it is deserialized into.
 *
 * When the ESM and CJS builds are both loaded, compare the name of the error instead of using instanceof.
 * @property {string} path - Where the problem is in the JSON, such as items[1].name. Empty if it is the JSON itself.
 * @property {unknown} cause - The original error, if it was thrown by a JsonConverter.
 */
export class JsonMappingError extends TypeError {
  static {
    // Set on the prototype for the stack trace, which is created before instance fields are.
    Object.defineProperty(this.prototype, "name", { configurable: true, value: "JsonMappingError", writable: true });
  }

  declare public readonly cause?: unknown;

  public readonly path: string;

  public constructor(message: string, path: string, options?: { cause?: unknown }) {
    super(message, options);
    this.path = path;
  }
}

const identifier = /^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u;

/**
 * Adds a property name or array index to a path.
 */
export const joinPath = (parent: string, key: string | number): string => {
  if (typeof key === "number") {
    return `${parent}[${key}]`;
  }

  if (!identifier.test(key)) {
    return `${parent}[${JSON.stringify(key)}]`;
  }

  return parent === "" ? key : `${parent}.${key}`;
};
