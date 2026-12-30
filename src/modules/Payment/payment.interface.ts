export interface ZiinaPaymentIntentResponse {
  id: string;
  status: string;
  redirect_url: string;
}

export interface InitiatePaymentPayload {
  amount: number;
  currency?: string;
  bookingId?: string;
}

export interface InitiatePaymentDTO {
  amount: number;
  bookingId?: string;
}
