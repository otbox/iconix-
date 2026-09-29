import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import {
  normalizeCategory,
  PRODUCT_CATEGORIES,
} from '../constants/product-categories.constant.js';

@ValidatorConstraint({ name: 'isValidCategory', async: false })
export class IsValidCategoryConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && normalizeCategory(value) !== undefined;
  }

  defaultMessage(): string {
    return `category deve ser uma das seguintes opções: ${PRODUCT_CATEGORIES.join(', ')}`;
  }
}

export function IsValidCategory(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsValidCategoryConstraint,
    });
  };
}
