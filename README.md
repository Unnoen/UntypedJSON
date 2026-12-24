# UntypedJSON

##### Typed JSON. The name is a lie.

[![npm](https://img.shields.io/npm/v/@unnoen/untypedjson?logo=npm)](https://www.npmjs.com/package/@unnoen/untypedjson)
[![workflow](https://github.com/unnoen/untypedjson/actions/workflows/pull-request.yml/badge.svg?event=push&branch=main)](https://github.com/Unnoen/UntypedJSON)
---

A simple JSON deserializer and serializer for Node.js and the browser using TypeScript decorators.

Ever been working with JSON that uses inconsistent naming conventions? Then this is the library for you!

It supports nested classes, arrays, null/undefined values, has type safety and the ability to create custom deserializers and serializers.

It also has support for Mixins, so you can extend (multiple!) classes and override properties.

Designed to be lightweight with no dependencies. Your bundler will thank you.

Offers both CommonJS and ES Module builds, so you can use it with Node.js, Webpack, Rollup, Parcel, Vite etc.

- [Installation](#installation)
- [Upgrading to v3](#upgrading-to-v3)
- [Usage](#usage)
  - [Decorator modes](#decorator-modes)
  - [Simple Types](#simple-types)
  - [Type checking](#type-checking)
  - [Arrays](#arrays)
  - [Nested Classes](#nested-classes)
  - [Extending Classes](#extending-classes)
  - [Null & Undefined Values](#null--undefined-values)
  - [Default Values](#default-values)
  - [Custom Deserializers & Serializers](#custom-deserializers--serializers)
  - [Mixins](#mixins)
  - [Errors](#errors)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements](#acknowledgements)

## Installation

Just use your favourite package manager:

npm

`npm install @unnoen/untypedjson`

pnpm

`pnpm add @unnoen/untypedjson`

Yarn

`yarn add @unnoen/untypedjson`

## Upgrading to v3

v3 is a breaking release. Most code needs no changes, but check this list before upgrading, especially if you use converters, mixins, inheritance or `passUnknownProperties`.

- **`JsonConverter.Serialize` now actually runs when serializing.** Previously `SerializeObject` called the converter's `Deserialize` method instead, so any converter that wasn't symmetric silently produced wrong output. If you worked around this by making `Deserialize` do double duty, remove the workaround.
- **`JsonConverter` takes a second type parameter**: `JsonConverter<T, TJson = any>`. Converter signatures should now be `Serialize(value: T): TJson` and `Deserialize(value: TJson): T`. If you previously wrote `Deserialize(value: JsonType.STRING)`, write `Deserialize(value: string)`.
- **`PropertyNullability.PASS` now works.** It never matched before, so PASS properties were type checked and threw on null. They now pass the value through as intended.
- **Arrays of converters now work.** `@JsonProperty("dates", [DateConverter])` previously produced empty objects.
- **Mixin properties are now serialized.** `SerializeObject` previously left out anything added by `@JsonMixin`.
- **Mixins keep the getters, setters and methods they inherit**, from their parent classes and from their own mixins. Previously only members declared directly on the mixin were copied.
- **The class you mix into always wins over its mixins**, including anything it inherits from its parents. Previously a mixin replaced methods, getters and default values of the same name. If you relied on a mixin overriding a parent's method, call the mixin's version from your class instead.
- **`mapClassProperties` works with inheritance and mixins.** Previously it also required inherited and mixin properties under their class names, and threw when they were missing.
- **`passUnknownProperties` only copies keys nothing else maps.** Inherited and mixin properties are no longer duplicated under their JSON names, and an unknown key can no longer overwrite a mapped property.
- **`@JsonOptions` now applies when serializing.** `passUnknownProperties` was ignored by `SerializeObject`, and `defaultNullabilityMode` only took effect once the class had been deserialized.
- **Overriding an inherited `@JsonProperty` now replaces it.** Previously the parent's mapping was still required when deserializing and still written when serializing.
- **`passUnknownProperties` ignores `__proto__`.** Previously a `__proto__` key in the JSON could replace the prototype of the deserialized object.
- **Errors caused by the JSON are now a `JsonMappingError` with a `path`**, such as `items[1].n`. Missing properties are no longer a `ReferenceError`, and errors thrown by a converter's `Deserialize` are now wrapped, with the original in `cause`. Some messages have changed too. See [Errors](#errors).
- **Missing property errors no longer include the JSON.** It could contain sensitive values that ended up in logs.
- **The ESM and CJS builds can be used together.** Previously, decorating a class with one and deserializing it with the other silently gave an empty object.
- **Null and unset values are handled consistently.** Null JSON, null items in an array of classes, and a value that isn't an array for an array of converters now throw clear errors. When serializing, unset nested classes and arrays are written as `undefined` instead of throwing.
- **`@JsonProperty` checks your types at compile time.** A property whose type doesn't match the one you pass is now a compile error. Some generic properties need a cast. See [Type checking](#type-checking).
- **Top-level arrays are supported** with `DeserializeObject(json, [Person])` and `SerializeObject(people)`. Previously, serializing an array returned an empty object.
- **An array is no longer accepted where a class is expected.** Previously this gave an empty object if every property was optional.
- **`@JsonProperty` supports getters, setters and `accessor` fields with standard decorators**, as well as normal fields.
- **`@JsonProperty` throws on members it can't map**, such as static members, and methods or private members with standard decorators. Previously these were silently ignored.
- **Classes can reference themselves** with `() => MyClass`. This is required with standard decorators, where using the class directly throws. See [Nested Classes](#nested-classes).
- **TC39 standard decorators are supported** alongside legacy ones. See [Decorator modes](#decorator-modes).

## Usage

It's super simple to use.
Just decorate your class with `@JsonProperty`, the name of the JSON property and the type of the property.
Or set a default value for it to be inferred automatically!

Then use the `DeserializeObject` function to parse the JSON string or object into an instance of your class.

Or use the `SerializeObject` function to convert your class instance into a JSON object, ready to be stringified.

### Decorator modes

UntypedJSON works with **both** TC39 standard decorators and legacy `experimentalDecorators`. You don't configure anything in UntypedJSON; it detects which one your compiler is using.

For standard decorators, no tsconfig option is needed - they're the default in TypeScript 5 and above:

```json
{
  "compilerOptions": {}
}
```

For legacy decorators, opt in as before:

```json
{
  "compilerOptions": {
    "experimentalDecorators": true
  }
}
```

UntypedJSON stores its own metadata, so `emitDecoratorMetadata`, `reflect-metadata` and `Symbol.metadata` are never required.

**Which should you pick?** Standard decorators are what TypeScript, esbuild and Babel use by default, so they're a good choice for new projects. The proposal is still changing though (it moved back to [Stage 2.7](https://github.com/tc39/proposals#stage-27) in May 2026), so there's no rush to migrate if legacy decorators work for you.

No JavaScript engine runs standard decorators natively yet, so your build tool has to compile them:

- **Rolldown 1.6 and tsdown 0.23.12 or newer** compile them without a plugin, as long as `target` is a specific version such as `es2022`. With `esnext` or no target, they're left as they are.
- **Vite 8.4.5 and older Vite 8 releases** can't compile them, as they use an earlier version of Rolldown.

If your version can't compile them, either upgrade, stay on legacy decorators, or add the Babel plugin:

```ts
import babel from "@rolldown/plugin-babel";

export default defineConfig({
  plugins: [
    babel({
      presets: [
        {
          preset: () => ({
            plugins: [["@babel/plugin-proposal-decorators", { version: "2023-11" }]],
          }),
          rolldown: { filter: { code: "@" } },
        },
      ],
    }),
  ],
});
```

**One behavioural difference.** Standard field decorators are not told which class declares them, so a base class's properties are registered against the class you actually construct. This only matters if you use `@JsonOptions` on a base class and deserialize a subclass: under legacy decorators the base's own options apply to its properties, whereas under standard decorators the constructed class's options apply to all of them.

### Simple Types

You can either use the provided `JsonType` enum or the built-in `String`, `Number`, and `Boolean` constructors so that the parser knows how to parse the value.

Or, provide a default value to infer the type automatically!

```ts
import { DeserializeObject, JsonProperty, JsonType } from "@unnoen/untypedjson";

class Person {
  @JsonProperty("fn", JsonType.STRING) // You can use the JsonType enum...
  public name: string;

  @JsonProperty("a", Number) // ...or the built-in constructors.
  public age: number;

  // We can set a default value to infer the type automatically!
  // In this case, the parser knows it's a string.
  @JsonProperty("o")
  public occupation = "Unemployed";
}

const jsonString = '{"fn": "John Doe", "a": 42, "o": "Software Engineer"}';

const person = DeserializeObject(jsonString, Person);

// Now we can use our own property names!
console.log(person.name); // John Doe
console.log(person.age); // 42
console.log(person.occupation); // Software Engineer
```

You can also import the `JsonType` constants directly if that's more your style.

```ts
import { DeserializeObject, JsonProperty, STRING } from "@unnoen/untypedjson";

class Person {
  @JsonProperty("fn", STRING)
  public name: string;
}

// ...
```

### Type checking

TypeScript checks that the type you pass to `@JsonProperty` matches the property. This needs TypeScript 5.0 or newer.

```ts
class Person {
  @JsonProperty("a", Number)
  public age: string; // Error: The type passed to @JsonProperty does not match the property
}
```

The property can be wider or narrower than the type you pass, so enums, string unions, subclasses and nullable properties all work.

These aren't checked at compile time:

- Properties using `JsonType.ANY`, or with no type passed.
- Whether a property allows null when you use `PropertyNullability.PASS`.
- `private` and `protected` properties with legacy decorators, as TypeScript doesn't expose their types.

TypeScript can't compare some generic properties, such as `items: T[]` with `[Item]`, and reports an error. Cast the type to skip the compile-time check. The JSON is still checked at runtime:

```ts
class Item {
  @JsonProperty("id", Number)
  public id: number;
}

class Page<T extends Item> {
  @JsonProperty("items", [Item] as any)
  public items: T[];
}
```

### Arrays

Just wrap your type in an array.
The parser will automatically detect it and parse it as an array.

```ts
import { DeserializeObject, JsonProperty, JsonType } from "@unnoen/untypedjson";

class Person {
  @JsonProperty("aka", [JsonType.STRING])
  public aliases: string[];
}

const jsonString = '{"aka": ["John", "Doe"]}';

const person = DeserializeObject(jsonString, Person);

console.log(person.aliases); // ["John", "Doe"]
console.log(person.aliases[0]); // John
```

If the JSON itself is an array, wrap the class in an array too:

```ts
const people = DeserializeObject('[{"aka": ["John"]}, {"aka": ["Jane"]}]', [Person]);

console.log(people[1].aliases); // ["Jane"]
console.log(SerializeObject(people)); // [{ aka: ["John"] }, { aka: ["Jane"] }]
```

### Nested Classes

Just use the class as the type.

```ts
import { DeserializeObject, JsonProperty, JsonType } from "@unnoen/untypedjson";

class Person {
  @JsonProperty("fn", JsonType.STRING)
  public name: string;

  @JsonProperty("a", JsonType.NUMBER)
  public age: number;
}

class Company {
  @JsonProperty("cn", JsonType.STRING)
  public name: string;

  @JsonProperty("employees", [Person]) // You can also use them in arrays!
  public employees: Person[];
}

const jsonString = '{"cn": "ACME Inc.", "employees": [{"fn": "John Doe", "a": 42}]}';

const company = DeserializeObject(jsonString, Company);

console.log(company.name); // ACME Inc.
console.log(company.employees[0].name); // John Doe
```

If a class references itself, or a class defined later, wrap it in an arrow function:

```ts
class Category {
  @JsonProperty("n", JsonType.STRING)
  public name: string;

  @JsonProperty("sub", [() => Category])
  public subcategories: Category[];
}
```

It must be an arrow function, not a regular `function`.

### Extending Classes

Just extend the class and use the `@JsonProperty` decorator on the properties you want to override.

```ts
import { DeserializeObject, JsonProperty, JsonType } from "@unnoen/untypedjson";

class Person {
  @JsonProperty("fn", JsonType.STRING)
  public name: string;

  @JsonProperty("a", JsonType.NUMBER)
  public age: number;
}

class Employee extends Person {
  @JsonProperty("s", JsonType.NUMBER)
  public salary: number;
}

const jsonString = '{"fn": "John Doe", "a": 42, "s": 100000}';

const employee = DeserializeObject(jsonString, Employee);

console.log(employee.name); // John Doe
console.log(employee.salary); // 100000
```

### Null & Undefined Values

If you want to allow null or undefined values, just use the `PropertyNullability` enum.

- `PropertyNullability.MAP` will attempt to map the value to the type of the property, and throws if it's null. (default)
- `PropertyNullability.IGNORE` will skip the property entirely if it's null or undefined, leaving any default value in place.
- `PropertyNullability.PASS` will assign the null or undefined through as-is, without type checking it.

```ts
import { DeserializeObject, JsonProperty, JsonType, PropertyNullability } from "@unnoen/untypedjson";

class Person {
  @JsonProperty("fn", JsonType.STRING)
  public name: string;

  @JsonProperty("a", JsonType.NUMBER, PropertyNullability.IGNORE)
  public age: number;
}

const jsonString = '{"fn": "John Doe"}';

const person = DeserializeObject(jsonString, Person);

console.log(person.name); // John Doe
console.log(person.age); // undefined
```

### Default Values

If you want to set a default value, just set it in the initializer.

Setting a default value means you don't need to specify the type of the property; it will be inferred. (Unless you want to override it!)

Make sure to set the `PropertyNullability` to `PropertyNullability.IGNORE` so that the parser doesn't override it!

```ts
import { DeserializeObject, JsonProperty, JsonType, PropertyNullability } from "@unnoen/untypedjson";

class Person {
  @JsonProperty("fn", JsonType.STRING)
  public name: string;

  @JsonProperty("a", JsonType.NUMBER, PropertyNullability.IGNORE)
  public age: number = 42;

  @JsonProperty("o")
  public occupation = "Unemployed";
}

const jsonString = '{"fn": "John Doe", "o": "Software Engineer"}';

const person = DeserializeObject(jsonString, Person);

console.log(person.name); // John Doe
console.log(person.age); // 42
console.log(person.occupation); // Software Engineer
```

### Custom Deserializers & Serializers

If you want to use a custom deserializer or serializer, just extend the `JsonConverter` class and override the `Deserialize` and `Serialize` methods.

`JsonConverter<T, TJson>` takes two type parameters: `T` is the type your class holds, and `TJson` is the type in the JSON. `TJson` defaults to `any`.

Converters work in arrays too - `@JsonProperty("dates", [DateConverter])` runs the converter over each element.

Make sure you implement your own type checking!

```ts
import { DeserializeObject, JsonConverter, JsonProperty, JsonType } from "@unnoen/untypedjson";

class DateConverter extends JsonConverter<Date, string> {
  public Serialize(value: Date): string {
    return value.toISOString();
  }

  public Deserialize(value: string): Date {
    return new Date(value);
  }
}

class Person {
  @JsonProperty("fn", JsonType.STRING)
  public name: string;

  @JsonProperty("b", DateConverter)
  public birthday: Date;
}

const jsonString = '{"fn": "John Doe", "b": "1990-01-01"}';

const person = DeserializeObject(jsonString, Person);

console.log(person.name); // John Doe
console.log(person.birthday.getFullYear()); // 1990
```

### Mixins

Ever wanted to add properties to a class from multiple other classes? Well now you can!

Use `@JsonMixin` to inherit properties from multiple classes. It also inherits the `@JsonProperty` decorators and getters/setters.

Make sure to define the interface for the class you're mixing in!

If a name is used more than once, the class you're mixing into wins, including anything it inherits from its parents. After that, later mixins win over earlier ones.

```ts
import { DeserializeObject, JsonMixin, JsonProperty, JsonType } from "@unnoen/untypedjson";

interface EmployeePerson extends Person, Employee {} // You must define the interface otherwise the compiler will complain.

class Person {
  @JsonProperty("fn", JsonType.STRING)
  public name: string;
}

class Employee {
  @JsonProperty("s", JsonType.NUMBER)
  public salary: number;
}

@JsonMixin(Person, Employee)
class EmployeePerson {
  // This class will have the properties from Person and Employee
}

const jsonString = '{"fn": "John Doe", "s": 100000}';

const employee = DeserializeObject(jsonString, EmployeePerson);

console.log(employee.name); // John Doe
console.log(employee.salary); // 100000
```

### Errors

If the JSON doesn't match your class, `DeserializeObject` throws a `JsonMappingError`. Its `path` tells you where the problem is, using the names in the JSON.

```ts
import { DeserializeObject, JsonMappingError, JsonProperty } from "@unnoen/untypedjson";

class Item {
  @JsonProperty("n", Number)
  public quantity: number;
}

class Order {
  @JsonProperty("items", [Item])
  public items: Item[];
}

try {
  DeserializeObject('{"items": [{"n": 1}, {"n": "2"}]}', Order);
} catch (error) {
  if (error instanceof JsonMappingError) {
    console.log(error.path); // items[1].n
    console.log(error.message); // Property items[1].n is not a number. It is a string.
  }
}
```

- Names that aren't valid identifiers are quoted, such as `items[1]["first name"]`.
- The path is empty if the problem is the JSON itself, such as `null` instead of an object.
- If an array contains an invalid item, the message names the array and the path points to the item.
- If a converter's `Deserialize` throws, the original error is in `error.cause` and its message is included, so keep sensitive values out of it. If that converter calls `DeserializeObject` itself, the path stops at the value passed to the converter, and `error.cause` has the rest.

`JsonMappingError` extends `TypeError`. Mistakes in your classes, such as a property without a type, throw a plain `TypeError`, and invalid JSON strings throw a `SyntaxError` as usual.

If your app loads both the ESM and CJS builds, check `error.name === "JsonMappingError"` instead of using `instanceof`.

## Configuration

There are multiple ways to pass in options, you can do it on a per-class basis with the `@JsonOptions` decorator, or for the entire deserializer/serializer.

```ts
import { DeserializeObject, JsonOptions, JsonProperty, JsonType } from "@unnoen/untypedjson";

@JsonOptions({
  // Options go here...
  mapClassProperties: true,
})
class Person {
  @JsonProperty("fn", JsonType.STRING)
  public name: string;
}

const jsonString = '{"fn": "John Doe"}';

const person = DeserializeObject(jsonString, Person, {
  // ...or here.
  passUnknownProperties: true,
});

console.log(person.name); // John Doe
```

### Options

| Option                   | Method                                                         | Type                  | Default                   | Description                                                                          |
| ------------------------ | -------------------------------------------------------------- | --------------------- | ------------------------- | ------------------------------------------------------------------------------------ |
| `defaultNullabilityMode` | `@JsonOptions`                                                 | `PropertyNullability` | `PropertyNullability.MAP` | The default nullability for all properties in the class.                             |
| `mapClassProperties`     | `@JsonOptions`<br/>`DeserializeOptions`                        | `boolean`             | `false`                   | Whether to automatically map class properties to JSON properties if the names match. |
| `passUnknownProperties`  | `@JsonOptions`<br/>`DeserializeOptions`<br/>`SerializeOptions` | `boolean`             | `false`                   | Whether to pass unknown properties to the class.                                     |

## Contributing

No pull request is too small!

If you want to contribute, just fork the repository and create a pull request into the `main` branch.

This project uses [Yarn Berry](https://yarnpkg.com/getting-started/install) for package management, however you can use npm if you want, it should work just fine.

Node.js 22.18 or newer is required for development. The published package itself has no such requirement.

| Command              | What it does                                                                            |
| -------------------- | --------------------------------------------------------------------------------------- |
| `yarn build`         | Bundles ESM, CJS and type declarations with [tsdown](https://tsdown.dev/)               |
| `yarn test`          | Runs the test suite with [Vitest](https://vitest.dev/)                                  |
| `yarn test:coverage` | Runs the test suite with coverage                                                       |
| `yarn typecheck`     | Type checks the source and the tests                                                    |
| `yarn lint`          | Lints with [Oxlint](https://oxc.rs/docs/guide/usage/linter), including type-aware rules |
| `yarn lint:fix`      | Lints and applies safe fixes                                                            |
| `yarn format`        | Formats with [Oxfmt](https://oxc.rs/docs/guide/usage/formatter)                         |
| `yarn format:check`  | Checks formatting without writing                                                       |

Linting and tests are run on every commit, but don't worry if it fails! The most important part is contributing, linting issues and tests can be fixed later. :)

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details

TL;DR - Do whatever you want with it. Just don't sue me if it breaks.
I'd appreciate it if you could link back to this repository though. :)

## Acknowledgements

- [json2typescript](https://www.npmjs.com/package/json2typescript)
  - UntypedJSON is heavily inspired by this project. I wanted a lightweight alternative and decided to make my own.
