import AsyncStorage from '@react-native-async-storage/async-storage';
import {createAxiosInstance} from '../axios/axios';

export type AccountDeletionStatus = {
  can_manage_company: boolean;
  is_last_manager: boolean;
  grace_days: number;
  company_deletion_scheduled_for: string | null;
};

async function api() {
  const tenant = (await AsyncStorage.getItem('tenant')) || undefined;
  return createAxiosInstance(tenant);
}

export async function fetchAccountDeletionStatus(): Promise<AccountDeletionStatus> {
  return (await (await api()).get('/api/auth/delete-account/')).data;
}

export async function deleteOwnAccount(password: string): Promise<void> {
  await (await api()).post('/api/auth/delete-account/', {password});
}

export async function requestCompanyDeletion(
  password: string,
): Promise<{scheduled_for: string}> {
  return (await (await api()).post('/api/auth/delete-company/', {password})).data;
}

export async function cancelCompanyDeletion(): Promise<void> {
  await (await api()).post('/api/auth/delete-company/cancel/', {});
}

/** The API layer may reject with an Axios error or with the bare `detail` string. */
export function accountDeletionErrorMessage(error: any): string {
  if (typeof error === 'string') {
    return error;
  }
  return (
    error?.response?.data?.detail ||
    error?.response?.data?.error ||
    'Something went wrong. Check your connection and try again.'
  );
}
