import { ConverterKey } from "./metadata";

/**
 * A base class for JSON converters.
 *
 * When extending this class, you must implement the Serialize and Deserialize methods.
 * Type checking is not performed when using a custom converter.
 * @template T The type the property holds on the class.
 * @template TJson The type the property holds in the JSON.
 * @returns {JsonConverter<T, TJson>}
 * @class
 * @abstract
 * @example
 * class DateConverter extends JsonConverter<Date, string> {
 *   public Serialize (value: Date): string {
 *     return value.toISOString();
 *   }
 *   public Deserialize (value: string): Date {
 *     return new Date(value);
 *   }
 * }
 *
 * class MyClass {
 *   \@JsonProperty('date', DateConverter)
 *   public date: Date;
 * }
 */
export abstract class JsonConverter<T, TJson = any> {
  static {
    Object.defineProperty(this.prototype, ConverterKey, { value: true });
  }

  /**
   * Serializes a value into its JSON representation.
   * @param {T} value The value held on the class.
   * @returns {TJson} The value to write to the JSON.
   */
  public abstract Serialize(value: T): TJson;

  /**
   * Deserializes a JSON value into the type the class holds.
   * @param {TJson} value The value read from the JSON.
   * @returns {T} The value to set on the class.
   */
  public abstract Deserialize(value: TJson): T;
}
