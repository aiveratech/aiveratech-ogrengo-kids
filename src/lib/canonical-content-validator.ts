import Ajv2020, { type AnySchema, type ErrorObject } from 'ajv/dist/2020.js';

export interface CanonicalValidationResult {
  valid: boolean;
  errors: ErrorObject[] | null;
}

/**
 * Builds a Draft 2020-12 validator for a supplied canonical schema.
 * Keep the schema as an explicit argument so callers can select a version;
 * this module does not silently bind content to an unversioned schema.
 */
export function createCanonicalContentValidator(schema: unknown) {
  const ajv = new Ajv2020({
    allErrors: true,
    strict: false,
    validateFormats: false,
  });
  const validate = ajv.compile(schema as AnySchema);

  return (value: unknown): CanonicalValidationResult => {
    const valid = validate(value);
    return {
      valid: Boolean(valid),
      errors: validate.errors ? [...validate.errors] : null,
    };
  };
}
