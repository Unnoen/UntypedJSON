import { JsonProperty, JsonType } from "../../src";

/**
 * Compile-time tests for checks that legacy decorators do not support.
 */
export class Matching {
  @JsonProperty("private", JsonType.STRING)
  private private: string;

  @JsonProperty("accessor", JsonType.STRING)
  public accessor accessor: string = "";

  @JsonProperty("member", JsonType.STRING)
  public member: string;
}

export class Mismatched {
  // @ts-expect-error The property has the wrong type.
  @JsonProperty("private", JsonType.STRING)
  private private: number;

  // @ts-expect-error The property has the wrong type.
  @JsonProperty("accessor", JsonType.STRING)
  public accessor accessor: number = 1;

  // @ts-expect-error Static members are not supported.
  @JsonProperty("member", JsonType.STRING)
  public static member: string;

  // @ts-expect-error Private members are not supported.
  @JsonProperty("member", JsonType.STRING)
  #member: string;
}
