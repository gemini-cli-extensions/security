# Prototype Pollution Remediation

## Description
Prototype Pollution occurs in JavaScript and TypeScript when attacker-controlled property keys (such as `__proto__`, `constructor`, or `prototype`) are used to modify `Object.prototype` or another shared prototype. Because nearly all plain objects inherit from `Object.prototype`, polluting it can corrupt application logic, bypass authorization checks, cause Denial of Service (DoS), or escalate to Cross-Site Scripting (XSS) and Remote Code Execution (RCE) through downstream gadgets.

## Remediation Strategy
1. **Block Dangerous Keys**: Explicitly reject or skip `__proto__`, `constructor`, and `prototype` at every level of recursive merges, deep clones, and nested path assignments.
2. **Use `Map` or Null-Prototype Objects**: Store untrusted key-value dictionaries in a `Map` or an object created with `Object.create(null)` so lookups and writes cannot traverse `Object.prototype`.
3. **Validate Against an Allowlist Schema**: Parse untrusted JSON/query payloads through a strict schema validator (e.g., `zod` without `.passthrough()`, or JSON Schema with `additionalProperties: false`) so only expected keys reach business logic.
4. **Do Not Rely Solely on `hasOwnProperty` on Source Objects**: `JSON.parse('{"__proto__": {"isAdmin": true}}')` creates `"__proto__"` as an own enumerable property, so `Object.hasOwn(source, key)` alone does not block it.

## Secure Coding Patterns

### Node.js (TypeScript/JavaScript)

```typescript
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function safeDeepMerge(
  target: Record<string, unknown>,
  source: Record<string, unknown>
): Record<string, unknown> {
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }

    const sourceValue = source[key];
    const targetValue = Object.hasOwn(target, key) ? target[key] : undefined;

    if (isPlainObject(sourceValue) && isPlainObject(targetValue)) {
      safeDeepMerge(targetValue, sourceValue);
    } else if (isPlainObject(sourceValue)) {
      target[key] = safeDeepMerge(Object.create(null), sourceValue);
    } else {
      target[key] = sourceValue;
    }
  }
  return target;
}
```

### Safe Dynamic Path Assignment

```typescript
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function safeSetByPath(
  target: Record<string, unknown>,
  segments: string[],
  value: unknown
): void {
  if (segments.length === 0) {
    return;
  }

  let current: Record<string, unknown> = target;
  for (let i = 0; i < segments.length; i++) {
    const key = String(segments[i]);
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden property key: ${key}`);
    }

    if (i === segments.length - 1) {
      current[key] = value;
      return;
    }

    if (
      !Object.hasOwn(current, key) ||
      typeof current[key] !== 'object' ||
      current[key] === null ||
      Array.isArray(current[key])
    ) {
      current[key] = Object.create(null);
    }
    current = current[key] as Record<string, unknown>;
  }
}
```

## Vulnerable vs Secure Comparison

### Vulnerable (Do Not Use)
```typescript
// VULNERABLE: JSON.parse('{"__proto__":{"isAdmin":true}}') pollutes Object.prototype
function merge(target: Record<string, any>, source: Record<string, any>) {
  for (const key in source) {
    if (typeof source[key] === 'object' && source[key] !== null) {
      if (!target[key]) {
        target[key] = {};
      }
      merge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}
```

### Secure
```typescript
// SECURE: Blocks forbidden keys and avoids traversing inherited properties on target
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function merge(target: Record<string, any>, source: Record<string, any>) {
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    const sourceVal = source[key];
    if (typeof sourceVal === 'object' && sourceVal !== null && !Array.isArray(sourceVal)) {
      if (
        !Object.hasOwn(target, key) ||
        typeof target[key] !== 'object' ||
        target[key] === null ||
        Array.isArray(target[key])
      ) {
        target[key] = Object.create(null);
      }
      merge(target[key], sourceVal);
    } else {
      target[key] = sourceVal;
    }
  }
  return target;
}
```
