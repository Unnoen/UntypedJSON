import { JsonConverter } from "../src";

export class PrefixConverter extends JsonConverter<string, string> {
  public Serialize(value: string): string {
    return `prefix-${value}`;
  }

  public Deserialize(value: string): string {
    return value.replace("prefix-", "");
  }
}

export class ShoutingPrefixConverter extends PrefixConverter {
  public override Serialize(value: string): string {
    return `prefix-${value.toUpperCase()}`;
  }
}
