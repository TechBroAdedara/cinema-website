import type { AuthTokens } from "@cinema/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthenticatedUser } from "@cinema/shared-types";
import { apiRequest } from "@/lib/api";

export interface LoginInput {
  email: string;
  password: string;
}
export interface RegisterInput extends LoginInput {
  firstName: string;
  lastName: string;
  verificationCode: string;
}
export interface EmailVerificationRequestResult {
  message: string;
  devCode?: string;
}

export function useGetCurrentUser() {
  const query = useQuery({
    queryKey: ["current-user"],
    queryFn: () => apiRequest<AuthenticatedUser>("/auth/me"),
    retry: false,
  });
  return {
    user: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}

export function useLogin() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: LoginInput) =>
      apiRequest<AuthTokens>("/auth/login", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["current-user"] }),
  });
  return {
    login: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error,
  };
}

export function useRequestEmailVerification() {
  const mutation = useMutation({
    mutationFn: (email: string) =>
      apiRequest<EmailVerificationRequestResult>(
        "/auth/email-verification/request",
        {
          method: "POST",
          body: JSON.stringify({ email }),
        },
      ),
  });
  return {
    requestVerification: mutation.mutateAsync,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    error: mutation.error,
  };
}

export function useRegister() {
  const mutation = useMutation({
    mutationFn: (input: RegisterInput) =>
      apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  });
  return {
    register: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error,
  };
}

export function useRequestPasswordReset() {
  const mutation = useMutation({
    mutationFn: (email: string) =>
      apiRequest("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
  });
  return {
    requestPasswordReset: mutation.mutateAsync,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    error: mutation.error,
  };
}

export function useResetPassword() {
  const mutation = useMutation({
    mutationFn: ({ token, password }: { token: string; password: string }) =>
      apiRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      }),
  });
  return {
    resetPassword: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error,
  };
}

export function useLogout() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => apiRequest("/auth/logout", { method: "POST" }),
    onSuccess: () => queryClient.setQueryData(["current-user"], null),
  });
  return {
    logout: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error,
  };
}
