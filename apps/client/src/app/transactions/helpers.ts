import type { CreateTransactionRequest, Transaction, UpdateTransactionRequest } from '@kijk/api/transactions/types';

import { noneValue } from '@/app/transactions/schemas';
import type { CreateTransactionValues, UpdateTransactionValues } from '@/app/transactions/schemas';
import { getToday } from '@/shared/utils/days';

/** Default values of the form for a new transaction. */
export function getCreateDefaultValues(): CreateTransactionValues {
  return {
    accountId: noneValue,
    amount: Number.NaN,
    bookingDate: getToday(),
    categoryId: noneValue,
    counterparty: '',
    direction: 'expense',
    isTransfer: false,
    pending: false,
    purpose: '',
  };
}

/** Form values of an existing transaction. */
export function toFormValues(transaction: Transaction): UpdateTransactionValues {
  const amount = Number(transaction.amount);
  return {
    accountId: transaction.accountId ?? noneValue,
    amount: Math.abs(amount),
    bookingDate: transaction.bookingDate,
    categoryId: transaction.categoryId ?? noneValue,
    counterparty: transaction.counterparty ?? '',
    direction: amount < 0 ? 'expense' : 'income',
    isTransfer: transaction.isTransfer,
    pending: transaction.status === 'Pending',
    purpose: transaction.purpose ?? '',
  };
}

/** Request for a new transaction; expenses are sent as negative amounts. */
export function toCreateRequest(values: CreateTransactionValues): CreateTransactionRequest {
  return {
    accountId: values.accountId === noneValue ? null : values.accountId,
    amount: values.direction === 'expense' ? -values.amount : values.amount,
    bookingDate: values.bookingDate,
    categoryId: values.categoryId === noneValue ? null : values.categoryId,
    counterparty: values.counterparty || null,
    isTransfer: values.isTransfer,
    purpose: values.purpose || null,
    status: values.pending ? 'Pending' : 'Booked',
  };
}

/** Request for a changed transaction; expenses are sent as negative amounts. */
export function toUpdateRequest(values: UpdateTransactionValues): UpdateTransactionRequest {
  return {
    accountId: values.accountId === noneValue ? null : values.accountId,
    amount: values.direction === 'expense' ? -values.amount : values.amount,
    bookingDate: values.bookingDate,
    categoryId: values.categoryId === noneValue ? null : values.categoryId,
    counterparty: values.counterparty || null,
    isTransfer: values.isTransfer,
    purpose: values.purpose || null,
    status: values.pending ? 'Pending' : 'Booked',
  };
}
