import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";

export interface HoldResponse {
  id: string;
  expiresAt: string;
  guestToken?: string;
}
export interface BookingResponse {
  reference: string;
  status: string;
  subtotalMinor: number;
  discountMinor: number;
  feeMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  expiresAt: string;
}

export function useHoldSeats(showtimeId: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (screeningSeatIds: string[]) =>
      apiRequest<HoldResponse>(
        `/public/showtimes/${encodeURIComponent(showtimeId)}/seat-holds`,
        { method: "POST", body: JSON.stringify({ screeningSeatIds }) },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["showtime-seats", showtimeId],
      }),
  });
  return {
    holdSeats: mutation.mutateAsync,
    hold: mutation.data ?? null,
    isPending: mutation.isPending,
    error: mutation.error,
  };
}

export interface CreateBookingInput {
  holdId: string;
  guestToken?: string;
  email: FormDataEntryValue | null;
  firstName: FormDataEntryValue | null;
  lastName: FormDataEntryValue | null;
  phone?: FormDataEntryValue;
  promotionCode?: FormDataEntryValue;
  idempotencyKey: string;
}

export function useCreateBooking() {
  const mutation = useMutation({
    mutationFn: ({ idempotencyKey, ...booking }: CreateBookingInput) =>
      apiRequest<BookingResponse>("/public/bookings", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(booking),
      }),
  });
  return {
    createBooking: mutation.mutateAsync,
    booking: mutation.data ?? null,
    isPending: mutation.isPending,
    error: mutation.error,
  };
}
